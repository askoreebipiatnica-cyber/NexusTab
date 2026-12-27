/**
 * Pure frame-rate-independent progress ring interpolation helpers.
 * Keeps the SVG arc, spark head, trailing particles, and numeric readout
 * locked to a single floating-point value on every requestAnimationFrame tick.
 */

export interface ProgressStepOptions {
  /** Override max speed in percentage points per second. */
  maxSpeedPerSec?: number;
  /** Minimum speed floor used during completion sweep to 100%. */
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
 * Advances `current` toward `target` smoothly over `dtMs` milliseconds.
 * Caps instantaneous velocity so large jumps (e.g. 16% -> 64% or 64% -> 100%)
 * glide smoothly across intermediate percentages at 60fps without teleporting.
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
  const snapThreshold = options.snapThreshold ?? 0.08;
  if (diff <= snapThreshold) {
    return safeTarget;
  }

  const dtSec = Math.max(0.001, Math.min(0.05, dtMs / 1000));
  const isFinishing = safeTarget >= 100;
  const maxSpeed = options.maxSpeedPerSec ?? (isFinishing ? 82 : 68);
  const minSpeed = options.minSpeedPerSec ?? (isFinishing ? 34 : 10);
  const response = options.response ?? (isFinishing ? 6.4 : 5.2);

  // Exponential ease-out delta bounded by [minSpeed, maxSpeed]
  const expFactor = 1 - Math.exp(-response * dtSec);
  const expStep = diff * expFactor;
  const maxStep = maxSpeed * dtSec;
  const minStep = minSpeed * dtSec;

  const step = Math.min(diff, Math.max(Math.min(expStep, maxStep), Math.min(diff, minStep)));
  const next = safeCurrent + step;
  return safeTarget - next <= snapThreshold ? safeTarget : next;
}

/**
 * Computes exact SVG dash offset and spark head coordinates for a single
 * floating-point progress value so arc, head, and trailing dots stay aligned.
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
