/**
 * Pure frame-rate-independent progress ring interpolation helpers.
 * Drives the HiDPI canvas arc, comet head, trailing sparks, and numeric readout
 * from a single continuous floating-point value on every animation frame.
 */

export interface ProgressStepOptions {
  /** Override max speed in percentage points per second. */
  maxSpeedPerSec?: number;
  /** Minimum speed floor in percentage points per second. */
  minSpeedPerSec?: number;
  /** Exponential smoothing factor (larger = snappier response). */
  response?: number;
  /** Distance below which the animated value snaps cleanly to target. */
  snapThreshold?: number;
}

export interface SmoothArcMetrics {
  progress: number;
  circumference: number;
  dashOffset: number;
  headAngleDeg: number;
  headAngleRad: number;
  headX: number;
  headY: number;
}

export function clampProgress(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, value));
}

export interface SpringProgressState {
  value: number;
  velocity: number; // percentage points per second
}

export interface SpringStepOptions {
  /** Cruising speed cap in percentage points per second. */
  maxSpeedPerSec?: number;
  /** Spring stiffness controlling how quickly velocity builds toward target. */
  stiffness?: number;
  /** Snap distance below which value locks cleanly onto target. */
  snapThreshold?: number;
}

export type VideoRingPhase =
  | 'idle'
  | 'fetching'
  | 'downloading'
  | 'paused'
  | 'completed'
  | 'error';

export interface VideoStatusSnapshotLike {
  phase: VideoRingPhase;
  updatedAt: number;
  downloadId?: number | null;
}

export interface StatusAcceptOptions {
  /** True while the widget owns an active startup handshake or direct OS-folder stream. */
  localFlowActive?: boolean;
}

/**
 * Prevents stale or idle background status polls/broadcasts from resetting an
 * active fetching/downloading progress ring back to 0% (which causes visible blinking).
 */
export function shouldAcceptVideoStatusUpdate(
  prev: VideoStatusSnapshotLike,
  next: VideoStatusSnapshotLike,
  options: StatusAcceptOptions = {}
): boolean {
  if (
    Number.isFinite(next.updatedAt) &&
    Number.isFinite(prev.updatedAt) &&
    next.updatedAt < prev.updatedAt
  ) {
    return false;
  }
  if (
    options.localFlowActive &&
    (prev.phase === 'fetching' || prev.phase === 'downloading') &&
    (next.phase === 'idle' || (next.phase === 'fetching' && !next.downloadId))
  ) {
    return false;
  }
  if (
    prev.phase === 'fetching' &&
    next.phase === 'idle' &&
    !next.downloadId &&
    next.updatedAt <= prev.updatedAt
  ) {
    return false;
  }
  return true;
}

/**
 * Computes a gentle, monotonic continuous target while waiting on network
 * metadata (`fetching`) or chunk gaps (`downloading`) so the ring never freezes
 * motionless before the next byte event arrives.
 */
export function computeContinuousTarget(
  phase: VideoRingPhase,
  realProgress: number,
  currentDisplay: number,
  dtMs: number
): number {
  const safeReal = clampProgress(realProgress);
  const safeCurrent = clampProgress(currentDisplay);

  if (phase === 'idle' || phase === 'error') return 0;
  if (phase === 'completed') return 100;
  if (phase === 'paused') return Math.max(safeCurrent, safeReal);

  const dtSec = Math.max(0.001, Math.min(0.05, dtMs / 1000));

  if (phase === 'fetching') {
    // Gently glide toward 18% while resolving media URL so motion begins smoothly
    const fetchCeiling = Math.max(18, safeReal);
    const remaining = Math.max(0, fetchCeiling - safeCurrent);
    const creep = safeCurrent + remaining * (1 - Math.exp(-1.1 * dtSec));
    return Math.min(fetchCeiling, Math.max(safeReal, creep));
  }

  // Downloading: chase real progress monotonically, with a steady subtle trickle
  // up to min(94, real + 6) if network pauses briefly between chunks
  if (safeReal > safeCurrent) {
    return safeReal;
  }
  const softAheadCap = Math.min(94, Math.max(safeReal + 6, 18));
  if (safeCurrent < softAheadCap) {
    const trickle = safeCurrent + (softAheadCap - safeCurrent) * (1 - Math.exp(-0.65 * dtSec));
    return Math.min(softAheadCap, trickle);
  }
  return safeCurrent;
}

/**
 * Critically damped velocity-smoothed spring step.
 * Accelerates smoothly from 0 (no harsh speed snaps), cruises at a fluid readable
 * pace (~68 %/s downloading, ~88 %/s finishing), and eases softly to rest with
 * zero overshoot and zero backwards drift.
 */
export function stepSpringProgress(
  state: SpringProgressState,
  target: number,
  dtMs: number,
  options: SpringStepOptions = {}
): SpringProgressState {
  const safeCurrent = clampProgress(state.value);
  const safeTarget = clampProgress(target);

  if (safeTarget === 0) {
    return { value: 0, velocity: 0 };
  }

  if (safeTarget <= safeCurrent) {
    return {
      value: safeCurrent,
      velocity: Math.max(0, state.velocity * Math.exp(-14 * Math.min(0.05, dtMs / 1000))),
    };
  }

  const diff = safeTarget - safeCurrent;
  const snapThreshold = options.snapThreshold ?? 0.04;
  if (diff <= snapThreshold && state.velocity < 8) {
    return { value: safeTarget, velocity: 0 };
  }

  const dtSec = Math.max(0.001, Math.min(0.04, dtMs / 1000));
  const isFinishing = safeTarget >= 100;
  const maxSpeed = options.maxSpeedPerSec ?? (isFinishing ? 88 : 68);
  const stiffness = options.stiffness ?? (isFinishing ? 32 : 24);
  // Critical damping ratio (2 * sqrt(k)) guarantees zero overshoot
  const damping = 2 * Math.sqrt(stiffness);

  // Desired cruising velocity scales down smoothly near target so deceleration feels liquid
  const desiredSpeed = Math.min(maxSpeed, Math.max(10, diff * (isFinishing ? 3.8 : 3.2)));
  const currentVel = Math.max(0, Number.isFinite(state.velocity) ? state.velocity : 0);

  // Smooth acceleration toward desired velocity using critically damped spring rate
  const accel = stiffness * (desiredSpeed - currentVel) / damping;
  const nextVel = Math.max(0, Math.min(maxSpeed, currentVel + accel * dtSec));

  // Trapezoidal integration for frame-rate-independent smoothness across 60Hz/120Hz/144Hz
  const step = Math.min(diff, ((currentVel + nextVel) * 0.5) * dtSec);
  const nextValue = Math.min(safeTarget, safeCurrent + Math.max(step, Math.min(diff, 4 * dtSec)));

  if (safeTarget - nextValue <= snapThreshold) {
    return { value: safeTarget, velocity: 0 };
  }

  return {
    value: nextValue,
    velocity: nextVel,
  };
}

/**
 * Advances `current` toward `target` smoothly over `dtMs` milliseconds.
 * Kept for stateless callers & tests; ProgressRing uses velocity-smoothed `stepSpringProgress`.
 */
export function stepAnimatedProgress(
  current: number,
  target: number,
  dtMs: number,
  options: ProgressStepOptions = {}
): number {
  const safeCurrent = clampProgress(current);
  const safeTarget = clampProgress(target);

  // Instant reset when clearing back to idle/error
  if (safeTarget === 0) {
    return 0;
  }

  // Never slide backward while a download is moving forward
  if (safeTarget <= safeCurrent) {
    return safeCurrent;
  }

  const diff = safeTarget - safeCurrent;
  const snapThreshold = options.snapThreshold ?? 0.05;
  if (diff <= snapThreshold) {
    return safeTarget;
  }

  const dtSec = Math.max(0.001, Math.min(0.05, dtMs / 1000));
  const isFinishing = safeTarget >= 100;
  const maxSpeed = options.maxSpeedPerSec ?? (isFinishing ? 165 : 125);
  const minSpeed = options.minSpeedPerSec ?? (isFinishing ? 60 : 22);
  const response = options.response ?? (isFinishing ? 10.5 : 8.5);

  const expFactor = 1 - Math.exp(-response * dtSec);
  const expStep = diff * expFactor;
  const maxStep = maxSpeed * dtSec;
  const minStep = minSpeed * dtSec;

  const step = Math.min(diff, Math.max(Math.min(expStep, maxStep), Math.min(diff, minStep)));
  const next = safeCurrent + step;
  return safeTarget - next <= snapThreshold ? safeTarget : next;
}

/**
 * Computes exact arc dash offset and comet head coordinates for a single
 * floating-point progress value.
 */
export function computeSmoothArcMetrics(
  displayPct: number,
  radius: number,
  center: number
): SmoothArcMetrics {
  const progress = clampProgress(displayPct);
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress / 100);
  const headAngleDeg = -90 + (progress / 100) * 360;
  const headAngleRad = (headAngleDeg * Math.PI) / 180;
  return {
    progress,
    circumference,
    dashOffset,
    headAngleDeg,
    headAngleRad,
    headX: center + Math.cos(headAngleRad) * radius,
    headY: center + Math.sin(headAngleRad) * radius,
  };
}
