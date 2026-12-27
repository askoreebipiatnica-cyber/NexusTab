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

/**
 * Computes an asymptotic continuous creep target while waiting on network
 * metadata (`fetching`) or chunk gaps (`downloading`) so the ring never freezes
 * motionless at 8% or 16% before the next real byte event arrives.
 */
export function computeContinuousTarget(
  phase: 'idle' | 'fetching' | 'downloading' | 'paused' | 'completed' | 'error',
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
    // Gently glide toward 22% while resolving media URL so animation starts immediately
    const fetchCeiling = Math.max(22, safeReal);
    const remaining = Math.max(0, fetchCeiling - safeCurrent);
    const creep = safeCurrent + remaining * (1 - Math.exp(-1.4 * dtSec));
    return Math.min(fetchCeiling, Math.max(safeReal, creep));
  }

  // Downloading: chase real progress immediately, with a subtle forward trickle
  // only up to min(95, real + 6) if network pauses briefly between chunks
  if (safeReal > safeCurrent) {
    return safeReal;
  }
  const softAheadCap = Math.min(95, Math.max(safeReal + 6, 18));
  if (safeCurrent < softAheadCap) {
    const trickle = safeCurrent + (softAheadCap - safeCurrent) * (1 - Math.exp(-0.55 * dtSec));
    return Math.min(softAheadCap, trickle);
  }
  return safeCurrent;
}

/**
 * Advances `current` toward `target` smoothly over `dtMs` milliseconds.
 * Responsive & brisk (~120–165 %/s max) so large jumps like 16% -> 64% -> 100%
 * glide fluidly through intermediate percentages without feeling sluggish or teleporting.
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
