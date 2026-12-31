import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  SPRING_PRESETS,
  estimateSpringSettlingDurationMs,
  generateCssLinearSpring,
  solveSpringValueAtTime,
  stepSpring1D,
} from './springPhysics';

test('analytical spring solver starts at 0, overshoots elastically when underdamped, and settles cleanly at 1', () => {
  for (const preset of Object.values(SPRING_PRESETS)) {
    assert.equal(solveSpringValueAtTime(0, preset), 0);

    let peak = 0;
    for (let ms = 10; ms <= preset.durationMs; ms += 10) {
      const val = solveSpringValueAtTime(ms / 1000, preset);
      if (val > peak) peak = val;
    }

    assert.ok(
      peak > 1.02,
      `Expected underdamped overshoot > 1.02 for ${preset.name}, got ${peak}`
    );

    const settled = solveSpringValueAtTime(
      estimateSpringSettlingDurationMs(preset) / 1000,
      preset
    );
    assert.ok(
      Math.abs(settled - 1) < 0.01,
      `Expected ${preset.name} to settle near 1.0, got ${settled}`
    );
  }

  // Critically damped & overdamped springs converge monotonically without overshoot
  const critical = { stiffness: 400, damping: 40, mass: 1 };
  const over = { stiffness: 400, damping: 64, mass: 1 };
  for (let ms = 10; ms <= 600; ms += 20) {
    assert.ok(solveSpringValueAtTime(ms / 1000, critical) <= 1.0001);
    assert.ok(solveSpringValueAtTime(ms / 1000, over) <= 1.0001);
  }
});

test('generateCssLinearSpring outputs valid CSS linear() curves matching macos.css tokens', () => {
  const macosCss = fs.readFileSync('src/styles/macos.css', 'utf8');
  for (const [key, preset] of Object.entries(SPRING_PRESETS)) {
    const curve = generateCssLinearSpring(preset, preset.durationMs, 20);
    assert.ok(curve.startsWith('linear(0, '));
    assert.ok(curve.endsWith(', 1)'));
    assert.ok(
      macosCss.includes(`--spring-${key}: ${curve};`),
      `macos.css should contain exact solved --spring-${key} token`
    );
  }
});

test('stepSpring1D Euler stepper converges cleanly and clamps huge frame deltas safely', () => {
  let state = { value: 0, velocity: 0 };
  for (let i = 0; i < 90; i++) {
    state = stepSpring1D(state, 100, 1 / 60, SPRING_PRESETS.snappy);
  }
  assert.ok(Math.abs(state.value - 100) < 0.5, `Expected convergence near 100, got ${state.value}`);
  assert.ok(Math.abs(state.velocity) < 1, `Expected velocity near 0, got ${state.velocity}`);

  // Huge tab-resume dt (5 seconds) must stay finite and bounded
  const afterPause = stepSpring1D({ value: 0, velocity: 0 }, 1, 5.0, SPRING_PRESETS.bouncy);
  assert.ok(Number.isFinite(afterPause.value) && Math.abs(afterPause.value) < 5);
});

test('spring physics classes and reduced-motion guards are wired across interactive UI surfaces', () => {
  const macosCss = fs.readFileSync('src/styles/macos.css', 'utf8');
  assert.ok(macosCss.includes('.spring-tile'));
  assert.ok(macosCss.includes('.spring-tile-icon'));
  assert.ok(macosCss.includes('.spring-action-reveal'));
  assert.ok(macosCss.includes('.spring-modal-pop'));
  assert.ok(macosCss.includes('.spring-drawer-slide'));
  assert.ok(macosCss.includes('.spring-popover-pop'));
  assert.ok(macosCss.includes('.no-animations'));
  assert.ok(macosCss.includes('prefers-reduced-motion: reduce'));

  const gridSrc = fs.readFileSync('src/components/speeddial/SpeedDialGrid.tsx', 'utf8');
  assert.ok(gridSrc.includes('var(--spring-flip'));
  assert.ok(gridSrc.includes('spring-tile'));
  assert.ok(gridSrc.includes('spring-tile-icon'));

  const dockSrc = fs.readFileSync('src/components/dock/MessengerDock.tsx', 'utf8');
  assert.ok(dockSrc.includes('var(--spring-bouncy'));
  assert.ok(dockSrc.includes('spring-popover-pop'));

  const wsSrc = fs.readFileSync('src/components/speeddial/WorkspaceBar.tsx', 'utf8');
  assert.ok(wsSrc.includes('var(--spring-flip'));

  const settingsSrc = fs.readFileSync('src/components/settings/SettingsModal.tsx', 'utf8');
  assert.ok(settingsSrc.includes('spring-modal-pop'));

  const drawerSrc = fs.readFileSync('src/components/tabs/TabManagerDrawer.tsx', 'utf8');
  assert.ok(drawerSrc.includes('spring-drawer-slide'));
});
