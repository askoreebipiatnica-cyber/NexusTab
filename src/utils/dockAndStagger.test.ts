import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  computeContinuousDockMagnification,
  findClosestDockItemIndex,
  getDockMagnificationConfig,
  RESTING_DOCK_MAGNIFICATION,
} from './dockMagnification';
import {
  computeGridWaveStaggerMs,
  computeStaggerDelayMs,
} from './staggerAnimation';

test('continuous macOS Dock magnification peaks under cursor, decays smoothly with distance, and expands spacing', () => {
  const config = getDockMagnificationConfig('normal');
  const centerX = 500;

  const peak = computeContinuousDockMagnification({
    pointerX: centerX,
    itemCenterX: centerX,
    config,
    isPressed: false,
    animationsAllowed: true,
  });

  assert.equal(peak.scale, config.maxScale);
  assert.equal(peak.intensity, 1);
  assert.ok(peak.translateY < -6, `expected negative lift, got ${peak.translateY}`);
  assert.ok(peak.extraMarginPx > 8, `expected neighbor margin expansion, got ${peak.extraMarginPx}`);
  assert.ok(peak.cssTransform.includes('translate3d('));

  // Immediate neighbor (56px away) magnifies partially and less than peak
  const neighbor = computeContinuousDockMagnification({
    pointerX: centerX,
    itemCenterX: centerX + 56,
    config,
    isPressed: false,
    animationsAllowed: true,
  });
  assert.ok(neighbor.scale > 1.05 && neighbor.scale < peak.scale);
  assert.ok(neighbor.extraMarginPx > 0 && neighbor.extraMarginPx < peak.extraMarginPx);

  // Far icon beyond influence radius stays strictly at resting 1.0x
  const far = computeContinuousDockMagnification({
    pointerX: centerX,
    itemCenterX: centerX + config.influenceRadius + 20,
    config,
    isPressed: false,
    animationsAllowed: true,
  });
  assert.deepEqual(far, RESTING_DOCK_MAGNIFICATION);

  // Pressing reduces scale elastically while animations disabled snaps cleanly to resting
  const pressed = computeContinuousDockMagnification({
    pointerX: centerX,
    itemCenterX: centerX,
    config,
    isPressed: true,
    animationsAllowed: true,
  });
  assert.ok(pressed.scale < peak.scale);

  const reduced = computeContinuousDockMagnification({
    pointerX: centerX,
    itemCenterX: centerX,
    config,
    isPressed: false,
    animationsAllowed: false,
  });
  assert.deepEqual(reduced, RESTING_DOCK_MAGNIFICATION);
});

test('findClosestDockItemIndex resolves hovered slot cleanly without gaps', () => {
  const centers = [400, 456, 512, 568];
  assert.equal(findClosestDockItemIndex(452, centers, 36), 1);
  assert.equal(findClosestDockItemIndex(575, centers, 36), 3);
  assert.equal(findClosestDockItemIndex(200, centers, 36), null);
  assert.equal(findClosestDockItemIndex(null, centers, 36), null);
});

test('staggered entrance delays increase monotonically, cascade diagonally across grids, and respect max cap', () => {
  const d0 = computeStaggerDelayMs(0);
  const d1 = computeStaggerDelayMs(1);
  const d2 = computeStaggerDelayMs(2);
  const d20 = computeStaggerDelayMs(20, { maxDelayMs: 320 });

  assert.equal(d0, 0);
  assert.ok(d1 > d0 && d2 > d1);
  assert.ok(d20 <= 320, `expected capped delay <= 320ms, got ${d20}`);

  // Diagonal wave: (row 0, col 0) < (row 0, col 1) and (row 1, col 0) < (row 1, col 2)
  const topLeft = computeGridWaveStaggerMs(0, 6);
  const topSecond = computeGridWaveStaggerMs(1, 6);
  const secondRowFirst = computeGridWaveStaggerMs(6, 6);
  const bottomRight = computeGridWaveStaggerMs(17, 6);

  assert.ok(topLeft < topSecond);
  assert.ok(topLeft < secondRowFirst);
  assert.ok(secondRowFirst < bottomRight);
  assert.ok(bottomRight <= 380);
});

test('macOS Dock magnification and staggered entrance CSS & component contracts are wired properly', () => {
  const css = fs.readFileSync(
    path.resolve(process.cwd(), 'src/styles/macos.css'),
    'utf8'
  );
  assert.ok(css.includes('@keyframes staggerTileEnter'));
  assert.ok(css.includes('.stagger-tile-enter'));
  assert.ok(css.includes('.stagger-section-enter'));
  assert.ok(css.includes('.stagger-dock-item'));
  assert.ok(css.includes('.stagger-panel-enter'));
  assert.ok(css.includes('.dock-magnify-reflection'));

  const dock = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/dock/MessengerDock.tsx'),
    'utf8'
  );
  assert.ok(dock.includes('computeContinuousDockMagnification'));
  assert.ok(dock.includes('onPointerMove'));
  assert.ok(dock.includes('marginLeft'));
  assert.ok(dock.includes('stagger-dock-item'));

  const grid = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/speeddial/SpeedDialGrid.tsx'),
    'utf8'
  );
  assert.ok(grid.includes('computeGridWaveStaggerMs'));
  assert.ok(grid.includes('stagger-tile-enter'));
  assert.ok(grid.includes('data-stagger-delay'));

  const app = fs.readFileSync(
    path.resolve(process.cwd(), 'src/App.tsx'),
    'utf8'
  );
  assert.ok(app.includes('stagger-section-enter'));
});
