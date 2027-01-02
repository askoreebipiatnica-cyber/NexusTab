import {
  createIdleRadioSnapshot,
  RadioPlaybackSnapshot,
  RuntimeSendMessageLike,
  sanitizeRadioPlaybackSnapshot,
  sendRuntimeMessageFireAndForget,
} from '../background/radioController';
import { sanitizeRadioUrl } from '../utils/radioUrl';

/**
 * MV3 Offscreen Document audio host for Nexus Radio (reason: AUDIO_PLAYBACK).
 * Guarantees strictly ONE HTML5 Audio instance across all NexusTab tabs.
 */
const audio = new Audio();
audio.preload = 'none';
audio.crossOrigin = 'anonymous';

let currentSnapshot: RadioPlaybackSnapshot = createIdleRadioSnapshot(0.7);
let triedFallback = false;
let activeRequestId = 0;

function emitState(): void {
  currentSnapshot = {
    ...currentSnapshot,
    updatedAt: Date.now(),
  };
  const g = globalThis as unknown as {
    chrome?: {
      runtime?: RuntimeSendMessageLike;
    };
  };
  sendRuntimeMessageFireAndForget(g.chrome?.runtime, {
    type: 'NEXUS_OFFSCREEN_RADIO_STATE',
    state: currentSnapshot,
  });
}

function applyAudioVolume(): void {
  audio.volume = Math.min(1, Math.max(0, currentSnapshot.volume));
  audio.muted = currentSnapshot.muted;
}

function stopPlayback(nextStatus: RadioPlaybackSnapshot['status'] = 'ready'): void {
  activeRequestId += 1;
  triedFallback = false;
  try {
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
  } catch {
    // Ignore reset errors
  }
  currentSnapshot = {
    ...currentSnapshot,
    status: nextStatus,
    errorCode: nextStatus === 'error' ? currentSnapshot.errorCode : null,
  };
  emitState();
}

async function startStream(
  rawStreamUrl: string,
  reqId: number,
  isFallbackAttempt: boolean
): Promise<void> {
  const streamUrl = sanitizeRadioUrl(rawStreamUrl);
  if (!streamUrl || reqId !== activeRequestId) return;
  try {
    audio.crossOrigin = 'anonymous';
    audio.src = streamUrl;
    applyAudioVolume();
    await audio.play();
    if (reqId !== activeRequestId) return;
    currentSnapshot = {
      ...currentSnapshot,
      status: 'playing',
      errorCode: null,
    };
    emitState();
  } catch (err) {
    if (reqId !== activeRequestId) return;
    // Some radio streams fail CORS when crossOrigin='anonymous' is set; retry once without it
    if (audio.crossOrigin === 'anonymous') {
      try {
        audio.removeAttribute('crossorigin');
        audio.src = streamUrl;
        applyAudioVolume();
        await audio.play();
        if (reqId !== activeRequestId) return;
        currentSnapshot = {
          ...currentSnapshot,
          status: 'playing',
          errorCode: null,
        };
        emitState();
        return;
      } catch {
        // Proceed to fallback URL or error state
      }
    }

    if (!isFallbackAttempt && !triedFallback && currentSnapshot.fallbackUrl && currentSnapshot.fallbackUrl !== streamUrl) {
      triedFallback = true;
      await startStream(currentSnapshot.fallbackUrl, reqId, true);
      return;
    }

    const isMixedContent =
      streamUrl.startsWith('http://') &&
      typeof location !== 'undefined' &&
      location.protocol === 'https:';
    const message = err instanceof Error ? err.message : '';
    const isNotSupported = /not supported|source|format/i.test(message);

    currentSnapshot = {
      ...currentSnapshot,
      status: isNotSupported ? 'unavailable' : 'error',
      errorCode: isMixedContent
        ? 'mixed-content'
        : isNotSupported
          ? 'unavailable'
          : 'connection-failed',
    };
    emitState();
  }
}

audio.addEventListener('playing', () => {
  if (currentSnapshot.status !== 'playing') {
    currentSnapshot = { ...currentSnapshot, status: 'playing', errorCode: null };
    emitState();
  }
});

audio.addEventListener('waiting', () => {
  if (currentSnapshot.stationuuid && currentSnapshot.status === 'playing') {
    currentSnapshot = { ...currentSnapshot, status: 'loading' };
    emitState();
  }
});

audio.addEventListener('pause', () => {
  if (currentSnapshot.status === 'playing' || currentSnapshot.status === 'loading') {
    currentSnapshot = { ...currentSnapshot, status: 'paused' };
    emitState();
  }
});

audio.addEventListener('error', () => {
  if (!currentSnapshot.stationuuid || currentSnapshot.status === 'ready') return;
  if (!triedFallback && currentSnapshot.fallbackUrl && currentSnapshot.fallbackUrl !== audio.src) {
    triedFallback = true;
    void startStream(currentSnapshot.fallbackUrl, activeRequestId, true);
    return;
  }
  currentSnapshot = {
    ...currentSnapshot,
    status: 'error',
    errorCode: 'connection-failed',
  };
  emitState();
});

const g = globalThis as unknown as {
  chrome?: {
    runtime?: {
      id?: string;
      onMessage?: {
        addListener: (
          fn: (
            msg: unknown,
            sender: unknown,
            sendResponse: (res?: unknown) => void
          ) => boolean | void
        ) => void;
      };
    };
  };
};

g.chrome?.runtime?.onMessage?.addListener((message, sender, sendResponse) => {
  const runtimeId = g.chrome?.runtime?.id;
  const senderObj =
    sender && typeof sender === 'object'
      ? (sender as { id?: unknown; tab?: unknown })
      : null;
  if (runtimeId && (!senderObj || senderObj.id !== runtimeId)) {
    return undefined;
  }
  if (senderObj && senderObj.tab !== undefined) {
    return undefined;
  }
  if (!message || typeof message !== 'object') return undefined;
  const msg = message as {
    type?: unknown;
    payload?: unknown;
    volume?: unknown;
    muted?: unknown;
  };

  const respondSafely = (payload: RadioPlaybackSnapshot): void => {
    try {
      sendResponse(payload);
    } catch {
      // Ignore if caller port already closed
    }
  };

  if (msg.type === 'NEXUS_OFFSCREEN_RADIO_GET_STATE') {
    respondSafely(currentSnapshot);
    return undefined;
  }

  if (msg.type === 'NEXUS_OFFSCREEN_RADIO_PLAY') {
    try {
      const incoming = sanitizeRadioPlaybackSnapshot(msg.payload, currentSnapshot.volume);
      if (!incoming.streamUrl) {
        currentSnapshot = {
          ...incoming,
          status: 'unavailable',
          errorCode: 'no-stream',
        };
        emitState();
        respondSafely(currentSnapshot);
        return undefined;
      }
      activeRequestId += 1;
      const reqId = activeRequestId;
      triedFallback = false;
      currentSnapshot = {
        ...incoming,
        status: 'loading',
        errorCode: null,
      };
      emitState();
      void startStream(incoming.streamUrl, reqId, false);
    } catch {
      currentSnapshot = {
        ...currentSnapshot,
        status: 'error',
        errorCode: 'connection-failed',
      };
    }
    respondSafely(currentSnapshot);
    return undefined;
  }

  if (msg.type === 'NEXUS_OFFSCREEN_RADIO_PAUSE') {
    try {
      activeRequestId += 1;
      audio.pause();
      currentSnapshot = {
        ...currentSnapshot,
        status: 'paused',
        errorCode: null,
      };
      emitState();
    } catch {
      // Keep snapshot valid and still respond synchronously
    }
    respondSafely(currentSnapshot);
    return undefined;
  }

  if (msg.type === 'NEXUS_OFFSCREEN_RADIO_STOP') {
    try {
      stopPlayback('ready');
    } catch {
      // Keep snapshot valid and still respond synchronously
    }
    respondSafely(currentSnapshot);
    return undefined;
  }

  if (msg.type === 'NEXUS_OFFSCREEN_RADIO_SET_VOLUME') {
    try {
      const nextVol =
        typeof msg.volume === 'number' && Number.isFinite(msg.volume)
          ? Math.min(1, Math.max(0, msg.volume))
          : currentSnapshot.volume;
      const nextMuted =
        typeof msg.muted === 'boolean' ? msg.muted : currentSnapshot.muted;
      currentSnapshot = {
        ...currentSnapshot,
        volume: nextVol,
        muted: nextMuted,
      };
      applyAudioVolume();
      emitState();
    } catch {
      // Keep snapshot valid and still respond synchronously
    }
    respondSafely(currentSnapshot);
    return undefined;
  }

  return undefined;
});
