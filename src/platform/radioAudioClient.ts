import {
  createIdleRadioSnapshot,
  normalizeSnapshotForColdOpen,
  RADIO_STATE_STORAGE_KEY,
  RadioPlaybackSnapshot,
  sanitizeRadioPlaybackSnapshot,
} from '../background/radioController';
import { getPreferredStreamCandidates, RadioStation } from '../services/radioBrowser';

export type RadioStateListener = (snapshot: RadioPlaybackSnapshot) => void;

interface ChromeRuntimeLike {
  id?: string;
  offscreen?: unknown;
  sendMessage?: (
    message: unknown,
    callback?: (response?: unknown) => void
  ) => Promise<unknown> | void;
  onMessage?: {
    addListener: (
      fn: (
        message: unknown,
        sender: { id?: string; tab?: unknown } | undefined,
        sendResponse: () => void
      ) => void
    ) => void;
    removeListener: (
      fn: (
        message: unknown,
        sender: { id?: string; tab?: unknown } | undefined,
        sendResponse: () => void
      ) => void
    ) => void;
  };
  lastError?: { message?: string };
}

function getChromeRuntime(): ChromeRuntimeLike | null {
  const g = globalThis as unknown as { chrome?: { runtime?: ChromeRuntimeLike } };
  return g.chrome?.runtime ?? null;
}

function isExtensionRadioBridgeAvailable(): boolean {
  const rt = getChromeRuntime();
  return Boolean(rt && typeof rt.sendMessage === 'function' && 'offscreen' in (globalThis as { chrome?: { offscreen?: unknown } }).chrome!);
}

function sendSwRadioMessage<T = RadioPlaybackSnapshot | null>(
  message: Record<string, unknown>
): Promise<T | null> {
  const rt = getChromeRuntime();
  if (!rt?.sendMessage) return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const maybePromise = rt.sendMessage!(message, (res) => {
        if (rt.lastError) {
          resolve(null);
          return;
        }
        resolve((res ?? null) as T | null);
      });
      if (maybePromise && typeof (maybePromise as Promise<unknown>).then === 'function') {
        (maybePromise as Promise<unknown>)
          .then((res) => resolve((res ?? null) as T | null))
          .catch(() => resolve(null));
      }
    } catch {
      resolve(null);
    }
  });
}

// --- Web Preview / Fallback Singleton Audio Engine ---
// Guarantees strictly ONE HTML5 Audio element even outside Chrome extension offscreen API.
let webAudio: HTMLAudioElement | null = null;
let webSnapshot: RadioPlaybackSnapshot = createIdleRadioSnapshot(0.7);
let webTriedFallback = false;
let webRequestSeq = 0;
let webBroadcast: BroadcastChannel | null = null;
let listeners = new Set<RadioStateListener>();
let bridgeBound = false;
let extensionMessageHandler:
  | ((
      message: unknown,
      sender: { id?: string; tab?: unknown } | undefined,
      sendResponse: () => void
    ) => void)
  | null = null;

function getWebAudio(): HTMLAudioElement | null {
  if (typeof Audio === 'undefined') return null;
  if (!webAudio) {
    webAudio = new Audio();
    webAudio.preload = 'none';
    webAudio.addEventListener('playing', () => {
      if (webSnapshot.status !== 'playing') {
        updateWebSnapshot({ status: 'playing', errorCode: null });
      }
    });
    webAudio.addEventListener('waiting', () => {
      if (webSnapshot.stationuuid && webSnapshot.status === 'playing') {
        updateWebSnapshot({ status: 'loading' });
      }
    });
    webAudio.addEventListener('pause', () => {
      if (webSnapshot.status === 'playing' || webSnapshot.status === 'loading') {
        updateWebSnapshot({ status: 'paused' });
      }
    });
    webAudio.addEventListener('error', () => {
      if (!webSnapshot.stationuuid || webSnapshot.status === 'ready') return;
      if (
        !webTriedFallback &&
        webSnapshot.fallbackUrl &&
        webSnapshot.fallbackUrl !== webAudio?.src
      ) {
        webTriedFallback = true;
        void playWebStream(webSnapshot.fallbackUrl, webRequestSeq, true);
        return;
      }
      updateWebSnapshot({ status: 'error', errorCode: 'connection-failed' });
    });
  }
  return webAudio;
}

function getWebChannel(): BroadcastChannel | null {
  if (typeof BroadcastChannel === 'undefined') return null;
  if (!webBroadcast) {
    webBroadcast = new BroadcastChannel('nexus_radio_sync_v1');
    webBroadcast.onmessage = (ev) => {
      const data = ev.data as { type?: string; state?: unknown } | null;
      if (!data) return;
      if (data.type === 'state' && data.state) {
        const clean = sanitizeRadioPlaybackSnapshot(data.state, webSnapshot.volume);
        webSnapshot = clean;
        notifyListeners(clean);
      } else if (data.type === 'takeover' && webAudio && !webAudio.paused) {
        // Another tab started playback: stop this tab's player so two streams never overlap
        webAudio.pause();
      }
    };
  }
  return webBroadcast;
}

function notifyListeners(snapshot: RadioPlaybackSnapshot): void {
  for (const fn of listeners) {
    try {
      fn(snapshot);
    } catch {
      // Isolate listener errors
    }
  }
}

function persistWebSnapshot(snapshot: RadioPlaybackSnapshot): void {
  try {
    globalThis.localStorage?.setItem(
      RADIO_STATE_STORAGE_KEY,
      JSON.stringify(snapshot)
    );
  } catch {
    // Ignore storage quota issues
  }
}

function updateWebSnapshot(patch: Partial<RadioPlaybackSnapshot>): void {
  webSnapshot = {
    ...webSnapshot,
    ...patch,
    updatedAt: Date.now(),
  };
  persistWebSnapshot(webSnapshot);
  notifyListeners(webSnapshot);
  getWebChannel()?.postMessage({ type: 'state', state: webSnapshot });
}

async function playWebStream(
  url: string,
  reqId: number,
  isFallback: boolean
): Promise<void> {
  const el = getWebAudio();
  if (!el || reqId !== webRequestSeq) return;
  try {
    el.crossOrigin = 'anonymous';
    el.src = url;
    el.volume = Math.min(1, Math.max(0, webSnapshot.volume));
    el.muted = webSnapshot.muted;
    await el.play();
    if (reqId !== webRequestSeq) return;
    updateWebSnapshot({ status: 'playing', errorCode: null });
  } catch (err) {
    if (reqId !== webRequestSeq) return;
    // Retry once without CORS attribute because many Icecast/Shoutcast servers omit ACAO
    if (el.crossOrigin === 'anonymous') {
      try {
        el.removeAttribute('crossorigin');
        el.src = url;
        el.volume = Math.min(1, Math.max(0, webSnapshot.volume));
        el.muted = webSnapshot.muted;
        await el.play();
        if (reqId !== webRequestSeq) return;
        updateWebSnapshot({ status: 'playing', errorCode: null });
        return;
      } catch {
        // Continue to fallback / error handling
      }
    }
    if (!isFallback && !webTriedFallback && webSnapshot.fallbackUrl && webSnapshot.fallbackUrl !== url) {
      webTriedFallback = true;
      await playWebStream(webSnapshot.fallbackUrl, reqId, true);
      return;
    }
    const isMixedContent =
      url.startsWith('http://') &&
      typeof location !== 'undefined' &&
      location.protocol === 'https:';
    const errName = err instanceof Error ? err.name : '';
    const message = err instanceof Error ? err.message : '';
    const isAutoplay = errName === 'NotAllowedError' || /notallowed|interact|autoplay/i.test(message);
    const isNotSupported = errName === 'NotSupportedError' || /not supported|source|format/i.test(message);
    updateWebSnapshot({
      status: isNotSupported ? 'unavailable' : 'error',
      errorCode: isMixedContent
        ? 'mixed-content'
        : isAutoplay
          ? 'autoplay'
          : isNotSupported
            ? 'unavailable'
            : 'connection-failed',
    });
  }
}

function ensureExtensionListenerBound(): void {
  if (bridgeBound) return;
  const rt = getChromeRuntime();
  if (!rt?.onMessage?.addListener) return;
  bridgeBound = true;
  extensionMessageHandler = (message, sender) => {
    if (rt.id && sender) {
      if (sender.id !== rt.id || sender.tab !== undefined) return;
    }
    if (!message || typeof message !== 'object') return;
    const msg = message as { type?: unknown; state?: unknown };
    if (msg.type === 'NEXUS_RADIO_STATE_CHANGED' && msg.state) {
      const clean = sanitizeRadioPlaybackSnapshot(msg.state, webSnapshot.volume);
      webSnapshot = clean;
      notifyListeners(clean);
    }
  };
  rt.onMessage.addListener(extensionMessageHandler);
}

/**
 * Cleanly disposes singleton runtime listeners, BroadcastChannel, and preview audio element.
 */
export function disposeRadioAudioClient(): void {
  const rt = getChromeRuntime();
  if (extensionMessageHandler && rt?.onMessage?.removeListener) {
    try {
      rt.onMessage.removeListener(extensionMessageHandler);
    } catch {
      // Ignore runtime teardown errors
    }
  }
  extensionMessageHandler = null;
  bridgeBound = false;

  if (webBroadcast) {
    try {
      webBroadcast.close();
    } catch {
      // Ignore channel close errors
    }
    webBroadcast = null;
  }

  if (webAudio) {
    try {
      webAudio.pause();
      webAudio.removeAttribute('src');
      webAudio.load();
    } catch {
      // Ignore audio teardown errors
    }
    webAudio = null;
  }

  listeners.clear();
}

export async function getRadioPlaybackState(
  defaultVolume: number = 0.7
): Promise<RadioPlaybackSnapshot> {
  if (isExtensionRadioBridgeAvailable()) {
    ensureExtensionListenerBound();
    const res = await sendSwRadioMessage({ type: 'NEXUS_RADIO_GET_STATE' });
    if (res) {
      webSnapshot = sanitizeRadioPlaybackSnapshot(res, defaultVolume);
      return webSnapshot;
    }
  }
  getWebChannel();
  try {
    const raw = globalThis.localStorage?.getItem(RADIO_STATE_STORAGE_KEY);
    if (raw && !webAudio?.src) {
      webSnapshot = normalizeSnapshotForColdOpen(JSON.parse(raw), defaultVolume);
      return webSnapshot;
    }
  } catch {
    // Ignore parse error
  }
  return webSnapshot;
}

export function subscribeRadioPlaybackState(
  listener: RadioStateListener
): () => void {
  ensureExtensionListenerBound();
  getWebChannel();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export async function playRadioStation(
  station: RadioStation,
  displayCountryName: string,
  genreLabel: string,
  volume: number,
  muted: boolean
): Promise<RadioPlaybackSnapshot> {
  const candidates = getPreferredStreamCandidates(station);
  const payload: RadioPlaybackSnapshot = {
    stationuuid: station.stationuuid,
    stationName: station.name,
    countryCode: station.countrycode,
    countryName: displayCountryName || station.country,
    genre: genreLabel,
    favicon: station.favicon,
    streamUrl: candidates[0] ?? '',
    fallbackUrl: candidates[1] ?? '',
    status: candidates[0] ? 'loading' : 'unavailable',
    volume: Math.min(1, Math.max(0, volume)),
    muted,
    errorCode: candidates[0] ? null : 'no-stream',
    updatedAt: Date.now(),
  };

  if (isExtensionRadioBridgeAvailable()) {
    ensureExtensionListenerBound();
    const res = await sendSwRadioMessage({
      type: 'NEXUS_RADIO_PLAY',
      payload,
    });
    if (res) {
      webSnapshot = sanitizeRadioPlaybackSnapshot(res, volume);
      notifyListeners(webSnapshot);
      return webSnapshot;
    }
  }

  webRequestSeq += 1;
  const reqId = webRequestSeq;
  webTriedFallback = false;
  getWebChannel()?.postMessage({ type: 'takeover' });
  updateWebSnapshot(payload);
  if (payload.streamUrl) {
    void playWebStream(payload.streamUrl, reqId, false);
  }
  return webSnapshot;
}

export async function pauseRadioPlayback(): Promise<RadioPlaybackSnapshot> {
  if (isExtensionRadioBridgeAvailable()) {
    const res = await sendSwRadioMessage({ type: 'NEXUS_RADIO_PAUSE' });
    if (res) {
      webSnapshot = sanitizeRadioPlaybackSnapshot(res, webSnapshot.volume);
      notifyListeners(webSnapshot);
      return webSnapshot;
    }
  }
  webRequestSeq += 1;
  webAudio?.pause();
  updateWebSnapshot({ status: webSnapshot.stationuuid ? 'paused' : 'ready', errorCode: null });
  return webSnapshot;
}

export async function stopRadioPlayback(): Promise<RadioPlaybackSnapshot> {
  if (isExtensionRadioBridgeAvailable()) {
    const res = await sendSwRadioMessage({ type: 'NEXUS_RADIO_STOP' });
    if (res) {
      webSnapshot = sanitizeRadioPlaybackSnapshot(res, webSnapshot.volume);
      notifyListeners(webSnapshot);
      return webSnapshot;
    }
  }
  webRequestSeq += 1;
  webTriedFallback = false;
  if (webAudio) {
    webAudio.pause();
    webAudio.removeAttribute('src');
    webAudio.load();
  }
  updateWebSnapshot({ status: 'ready', errorCode: null });
  return webSnapshot;
}

export async function setRadioVolumeLevel(
  volume: number,
  muted: boolean
): Promise<RadioPlaybackSnapshot> {
  const safeVol = Math.min(1, Math.max(0, volume));
  if (isExtensionRadioBridgeAvailable()) {
    const res = await sendSwRadioMessage({
      type: 'NEXUS_RADIO_SET_VOLUME',
      volume: safeVol,
      muted,
    });
    if (res) {
      webSnapshot = sanitizeRadioPlaybackSnapshot(res, safeVol);
      notifyListeners(webSnapshot);
      return webSnapshot;
    }
  }
  if (webAudio) {
    webAudio.volume = safeVol;
    webAudio.muted = muted;
  }
  updateWebSnapshot({ volume: safeVol, muted });
  return webSnapshot;
}
