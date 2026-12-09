let monotonicCounter = 0;

/**
 * Generate a collision-free unique identifier backed by `crypto.randomUUID()`
 * with a monotonic counter + random fallback for older runtimes.
 */
export function generateUniqueId(prefix: string = 'id'): string {
  const g = globalThis as unknown as {
    crypto?: {
      randomUUID?: () => string;
    };
  };
  if (g.crypto && typeof g.crypto.randomUUID === 'function') {
    return `${prefix}-${g.crypto.randomUUID()}`;
  }
  monotonicCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${monotonicCounter.toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}
