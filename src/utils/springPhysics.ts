/**
 * Pure Hooke's Law Damped Harmonic Oscillator Spring Physics Engine.
 * Solves `m * x'' + c * x' + k * (x - 1) = 0` analytically for CSS `linear(...)`
 * easing generation and via semi-implicit Euler stepping for interactive RAF motion.
 */

export interface SpringConfig {
  stiffness: number;
  damping: number;
  mass?: number;
  initialVelocity?: number;
}

export interface SpringPreset extends Required<SpringConfig> {
  name: string;
  durationMs: number;
}

export const SPRING_PRESETS = {
  snappy: {
    name: 'snappy',
    stiffness: 420,
    damping: 28,
    mass: 0.9,
    initialVelocity: 0,
    durationMs: 420,
  },
  bouncy: {
    name: 'bouncy',
    stiffness: 360,
    damping: 20,
    mass: 0.95,
    initialVelocity: 0,
    durationMs: 560,
  },
  smooth: {
    name: 'smooth',
    stiffness: 290,
    damping: 25,
    mass: 1.0,
    initialVelocity: 0,
    durationMs: 500,
  },
  flip: {
    name: 'flip',
    stiffness: 340,
    damping: 24,
    mass: 1.0,
    initialVelocity: 0,
    durationMs: 480,
  },
} as const satisfies Record<string, SpringPreset>;

/**
 * Analytical displacement `x(t)` for a spring starting at `x(0) = 0` heading to `1`
 * at time `tSeconds >= 0`.
 */
export function solveSpringValueAtTime(
  tSeconds: number,
  config: SpringConfig
): number {
  if (tSeconds <= 0) return 0;
  const k = Math.max(1, config.stiffness);
  const c = Math.max(0.1, config.damping);
  const m = Math.max(0.05, config.mass ?? 1);
  const v0 = config.initialVelocity ?? 0;

  const omega0 = Math.sqrt(k / m);
  const zeta = c / (2 * Math.sqrt(k * m));
  const x0 = -1; // displacement relative to equilibrium target (1)

  if (zeta < 1) {
    // Underdamped harmonic oscillator (authentic spring overshoot & settle)
    const omegaD = omega0 * Math.sqrt(1 - zeta * zeta);
    const envelope = Math.exp(-zeta * omega0 * tSeconds);
    const A = x0;
    const B = (v0 + zeta * omega0 * x0) / omegaD;
    return (
      1 +
      envelope * (A * Math.cos(omegaD * tSeconds) + B * Math.sin(omegaD * tSeconds))
    );
  }

  if (Math.abs(zeta - 1) < 1e-6) {
    // Critically damped
    const envelope = Math.exp(-omega0 * tSeconds);
    return 1 + envelope * (x0 + (v0 + omega0 * x0) * tSeconds);
  }

  // Overdamped
  const sqrtTerm = Math.sqrt(zeta * zeta - 1);
  const r1 = -omega0 * (zeta - sqrtTerm);
  const r2 = -omega0 * (zeta + sqrtTerm);
  const c2 = (v0 - r1 * x0) / (r2 - r1);
  const c1 = x0 - c2;
  return 1 + c1 * Math.exp(r1 * tSeconds) + c2 * Math.exp(r2 * tSeconds);
}

/**
 * Estimate the natural settling duration (in milliseconds) where the spring stays
 * within `epsilon` of equilibrium `1.0`.
 */
export function estimateSpringSettlingDurationMs(
  config: SpringConfig,
  epsilon = 0.002
): number {
  const stepSec = 0.01;
  const maxSec = 2.5;
  let lastOutsideSec = 0.16;

  for (let t = stepSec; t <= maxSec; t += stepSec) {
    const val = solveSpringValueAtTime(t, config);
    if (Math.abs(val - 1) > epsilon) {
      lastOutsideSec = t;
    }
  }

  return Math.max(180, Math.min(1200, Math.round((lastOutsideSec + 0.04) * 1000)));
}

/**
 * Compile a Hooke's Law spring into a CSS `linear(...)` easing function string
 * supported natively by Chromium / Chrome MV3 compositor animations.
 */
export function generateCssLinearSpring(
  config: SpringConfig,
  durationMs?: number,
  samples = 24
): string {
  const totalSec = (durationMs ?? estimateSpringSettlingDurationMs(config)) / 1000;
  const count = Math.max(8, Math.min(48, Math.round(samples)));
  const points: string[] = [];

  for (let i = 0; i <= count; i++) {
    if (i === 0) {
      points.push('0');
      continue;
    }
    if (i === count) {
      points.push('1');
      continue;
    }
    const t = (i / count) * totalSec;
    const value = solveSpringValueAtTime(t, config);
    const rounded = Math.round(value * 10000) / 10000;
    points.push(String(rounded));
  }

  return `linear(${points.join(', ')})`;
}

export interface SpringState1D {
  value: number;
  velocity: number;
}

/**
 * Advance a 1D spring one frame via semi-implicit Euler integration (clamped `dt`
 * for tab-switch safety).
 */
export function stepSpring1D(
  state: SpringState1D,
  target: number,
  dtSeconds: number,
  config: SpringConfig
): SpringState1D {
  const dt = Math.max(0.001, Math.min(0.033, dtSeconds));
  const m = Math.max(0.05, config.mass ?? 1);
  const displacement = state.value - target;
  const springForce = -config.stiffness * displacement;
  const dampingForce = -config.damping * state.velocity;
  const acceleration = (springForce + dampingForce) / m;
  const nextVelocity = state.velocity + acceleration * dt;
  const nextValue = state.value + nextVelocity * dt;
  return {
    value: nextValue,
    velocity: nextVelocity,
  };
}
