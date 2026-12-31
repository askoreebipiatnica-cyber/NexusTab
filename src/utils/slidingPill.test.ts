import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  HIDDEN_SLIDING_PILL,
  buildSlidingPillStyle,
  computeSlidingPillRect,
  hasSlidingPillChanged,
} from './slidingPill';

test('computeSlidingPillRect computes relative coordinates with scroll compensation and half-pixel snapping', () => {
  const container = { left: 100, top: 200, width: 500, height: 44 };
  const item = { left: 184.26, top: 204.74, width: 92.4, height: 34.1 };

  const geom = computeSlidingPillRect(container, item, 0, 0);
  assert.equal(geom.visible, true);
  assert.equal(geom.left, 84.5);
  assert.equal(geom.top, 4.5);
  assert.equal(geom.width, 92.5);
  assert.equal(geom.height, 34);

  // Scrollable horizontal / vertical tab bars add scroll offset cleanly and subtract border width
  const scrolled = computeSlidingPillRect(container, item, 40, 12, 1, 1);
  assert.equal(scrolled.left, 123.5);
  assert.equal(scrolled.top, 15.5);
  assert.equal(scrolled.visible, true);
});

test('computeSlidingPillRect returns hidden geometry for missing or collapsed targets', () => {
  const container = { left: 0, top: 0, width: 300, height: 40 };
  assert.deepEqual(computeSlidingPillRect(null, container), HIDDEN_SLIDING_PILL);
  assert.deepEqual(computeSlidingPillRect(container, null), HIDDEN_SLIDING_PILL);
  assert.deepEqual(
    computeSlidingPillRect(container, { left: 10, top: 4, width: 0, height: 32 }),
    HIDDEN_SLIDING_PILL
  );
  assert.deepEqual(
    computeSlidingPillRect(container, { left: 10, top: 4, width: 80, height: 0 }),
    HIDDEN_SLIDING_PILL
  );
});

test('hasSlidingPillChanged ignores tiny subpixel jitter and detects real geometry or visibility changes', () => {
  const a = { left: 10, top: 4, width: 80, height: 30, visible: true };
  const jitter = { left: 10.2, top: 4.1, width: 80.3, height: 30.1, visible: true };
  const moved = { left: 96, top: 4, width: 88, height: 30, visible: true };

  assert.equal(hasSlidingPillChanged(a, jitter), false);
  assert.equal(hasSlidingPillChanged(a, moved), true);
  assert.equal(hasSlidingPillChanged(a, HIDDEN_SLIDING_PILL), true);
  assert.equal(hasSlidingPillChanged(HIDDEN_SLIDING_PILL, HIDDEN_SLIDING_PILL), false);
});

test('buildSlidingPillStyle emits GPU translate3d transform and respects hidden override', () => {
  const geom = { left: 112.5, top: 4, width: 96, height: 32, visible: true };
  assert.deepEqual(buildSlidingPillStyle(geom, false), {
    transform: 'translate3d(112.5px, 4px, 0)',
    width: '96px',
    height: '32px',
    opacity: 1,
  });

  assert.equal(buildSlidingPillStyle(geom, true).opacity, 0);
  assert.equal(buildSlidingPillStyle(HIDDEN_SLIDING_PILL, false).opacity, 0);
});

test('Sliding Pill Tab Indicator CSS spring transitions and UI wiring contracts hold across app surfaces', () => {
  const css = fs.readFileSync(
    path.resolve(process.cwd(), 'src/styles/macos.css'),
    'utf8'
  );
  assert.ok(css.includes('.sliding-pill-track'));
  assert.ok(css.includes('.sliding-pill-indicator'));
  assert.ok(css.includes('transform var(--spring-snappy-ms) var(--spring-snappy)'));
  assert.ok(css.includes(".sliding-pill-indicator[data-pill-ready='false']"));
  assert.ok(css.includes('.sliding-pill-tab-active'));

  const workspaceBar = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/speeddial/WorkspaceBar.tsx'),
    'utf8'
  );
  assert.ok(workspaceBar.includes('useSlidingPill'));
  assert.ok(workspaceBar.includes('data-testid="workspace-sliding-pill"'));
  assert.ok(workspaceBar.includes('sliding-pill-indicator'));

  const settingsModal = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/settings/SettingsModal.tsx'),
    'utf8'
  );
  assert.ok(settingsModal.includes('data-testid="settings-sidebar-sliding-pill"'));
  assert.ok(settingsModal.includes('SlidingSegmentedControl'));
  assert.ok(settingsModal.includes('desktop-text-sliding-pill'));
  assert.ok(settingsModal.includes('icon-backdrop-sliding-pill'));
  assert.ok(settingsModal.includes('tile-size-sliding-pill'));

  const radio = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/radio/NexusRadio.tsx'),
    'utf8'
  );
  assert.ok(radio.includes('useSlidingPill'));
  assert.ok(radio.includes('data-testid="radio-tabs-sliding-pill"'));
});
