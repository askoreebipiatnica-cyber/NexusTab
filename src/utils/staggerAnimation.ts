/**
 * Pure choreographed staggered entrance timing helpers.
 * Uses subtle diagonal wave ordering and tapered delay caps so large grids
 * feel lively and rhythmic without ever delaying user interaction.
 */

export interface StaggerOptions {
  baseDelayMs?: number;
  stepMs?: number;
  maxDelayMs?: number;
}

/**
 * Computes a gently tapered linear stagger delay for sequential lists (dock icons,
 * folder items, macro desktop chrome), hard-capped to keep long lists snappy.
 */
export function computeStaggerDelayMs(
  index: number,
  options: StaggerOptions = {}
): number {
  const safeIndex = Math.max(0, Math.floor(Number.isFinite(index) ? index : 0));
  const baseDelayMs = options.baseDelayMs ?? 0;
  const stepMs = options.stepMs ?? 32;
  const maxDelayMs = options.maxDelayMs ?? 340;

  // Mild square-root taper after the first few items so later items accelerate slightly
  const rawOffset =
    safeIndex <= 4
      ? safeIndex * stepMs
      : 4 * stepMs + Math.pow(safeIndex - 4, 0.84) * stepMs;

  return Math.round(Math.min(maxDelayMs, baseDelayMs + rawOffset));
}

/**
 * Computes a diagonal top-left -> bottom-right wave stagger delay for 2D grids
 * using Manhattan distance (row + col) with a slight column tie-breaker so tiles
 * cascade organically across the Speed Dial canvas.
 */
export function computeGridWaveStaggerMs(
  index: number,
  columns: number,
  options: StaggerOptions = {}
): number {
  const safeIndex = Math.max(0, Math.floor(Number.isFinite(index) ? index : 0));
  const safeColumns = Math.max(1, Math.floor(Number.isFinite(columns) ? columns : 6));
  const baseDelayMs = options.baseDelayMs ?? 30;
  const stepMs = options.stepMs ?? 34;
  const maxDelayMs = options.maxDelayMs ?? 380;

  const row = Math.floor(safeIndex / safeColumns);
  const col = safeIndex % safeColumns;
  const waveRank = row + col * 0.85;

  const rawOffset =
    waveRank <= 5
      ? waveRank * stepMs
      : 5 * stepMs + Math.pow(waveRank - 5, 0.82) * stepMs;

  return Math.round(Math.min(maxDelayMs, baseDelayMs + rawOffset));
}
