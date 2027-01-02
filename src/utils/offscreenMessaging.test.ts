import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { sendRuntimeMessageFireAndForget } from '../background/radioController';
import { isAuthorizedOffscreenSender } from '../background/senderAuth';

test('sendRuntimeMessageFireAndForget reads runtime.lastError in callback mode', () => {
  let lastErrorReadCount = 0;
  let capturedMessage: unknown = null;

  const runtime = {
    get lastError() {
      lastErrorReadCount += 1;
      return { message: 'The message port closed before a response was received.' };
    },
    sendMessage(message: unknown, callback?: () => void) {
      capturedMessage = message;
      callback?.();
    },
  };

  sendRuntimeMessageFireAndForget(runtime, {
    type: 'NEXUS_OFFSCREEN_RADIO_STATE',
    state: { status: 'playing' },
  });

  assert.deepEqual(capturedMessage, {
    type: 'NEXUS_OFFSCREEN_RADIO_STATE',
    state: { status: 'playing' },
  });
  assert.equal(lastErrorReadCount, 1);
});

test('sendRuntimeMessageFireAndForget swallows Promise rejections and sync throws', async () => {
  let rejectionHandled = false;
  const onUnhandled = () => {
    rejectionHandled = true;
  };
  process.once('unhandledRejection', onUnhandled);

  try {
    sendRuntimeMessageFireAndForget(
      {
        sendMessage() {
          return Promise.reject(new Error('Receiving end does not exist.'));
        },
      },
      { type: 'NEXUS_OFFSCREEN_RADIO_STATE' }
    );

    sendRuntimeMessageFireAndForget(
      {
        sendMessage() {
          throw new Error('Extension context invalidated.');
        },
      },
      { type: 'NEXUS_OFFSCREEN_RADIO_STATE' }
    );

    sendRuntimeMessageFireAndForget(null, { type: 'NEXUS_OFFSCREEN_RADIO_STATE' });
    sendRuntimeMessageFireAndForget(undefined, { type: 'NEXUS_OFFSCREEN_RADIO_STATE' });

    await new Promise((resolve) => setTimeout(resolve, 10));
    assert.equal(rejectionHandled, false);
  } finally {
    process.removeListener('unhandledRejection', onUnhandled);
  }
});

test('isAuthorizedOffscreenSender preserves strict Wave 1-2 checks', () => {
  const runtimeId = 'ext123abc';
  const extRoot = `chrome-extension://${runtimeId}/`;
  const offscreenUrl = `${extRoot}offscreen.html`;

  assert.equal(
    isAuthorizedOffscreenSender(
      { id: runtimeId, url: offscreenUrl },
      runtimeId,
      extRoot,
      offscreenUrl
    ),
    true
  );
  assert.equal(
    isAuthorizedOffscreenSender(
      { id: runtimeId, url: `${offscreenUrl}?v=1` },
      runtimeId,
      extRoot,
      offscreenUrl
    ),
    true
  );
  assert.equal(
    isAuthorizedOffscreenSender(
      { id: runtimeId, tab: { id: 4, url: offscreenUrl }, url: offscreenUrl },
      runtimeId,
      extRoot,
      offscreenUrl
    ),
    false
  );
  assert.equal(
    isAuthorizedOffscreenSender(
      { id: 'other-ext', url: offscreenUrl },
      runtimeId,
      extRoot,
      offscreenUrl
    ),
    false
  );
  assert.equal(
    isAuthorizedOffscreenSender(
      { id: runtimeId, url: `${extRoot}index.html` },
      runtimeId,
      extRoot,
      offscreenUrl
    ),
    false
  );
});

test('offscreen, background, sessionRestore, and tabSwitcher close message ports cleanly', () => {
  const root = process.cwd();
  const offscreenSrc = fs.readFileSync(path.resolve(root, 'src/offscreen/radioAudio.ts'), 'utf-8');
  const bgSrc = fs.readFileSync(path.resolve(root, 'src/background/index.ts'), 'utf-8');
  const sessionSrc = fs.readFileSync(path.resolve(root, 'src/platform/sessionRestore.ts'), 'utf-8');
  const switcherSrc = fs.readFileSync(path.resolve(root, 'src/content/tabSwitcher.ts'), 'utf-8');

  // Offscreen script uses safe fire-and-forget sender, keeps sender check, and never returns true synchronously
  assert.ok(offscreenSrc.includes('sendRuntimeMessageFireAndForget('));
  assert.ok(offscreenSrc.includes('senderObj.tab !== undefined'));
  assert.equal(offscreenSrc.includes('return true;'), false);

  // Background acknowledges NEXUS_OFFSCREEN_RADIO_STATE while preserving isOffscreenSender()
  const stateBlockStart = bgSrc.indexOf("if (msg.type === 'NEXUS_OFFSCREEN_RADIO_STATE')");
  assert.ok(stateBlockStart > -1);
  const stateBlock = bgSrc.slice(stateBlockStart, stateBlockStart + 500);
  assert.ok(stateBlock.includes('if (!isOffscreenSender()) return undefined;'));
  assert.ok(stateBlock.includes('safeRespond({ ok: true });'));

  // Secondary callers read chrome.runtime.lastError inside sendMessage callbacks
  assert.ok(sessionSrc.includes('void g.chrome?.runtime?.lastError;'));
  assert.ok(switcherSrc.includes('if (chromeApi.runtime?.lastError)'));
  assert.equal(switcherSrc.includes('return true;'), false);
});
