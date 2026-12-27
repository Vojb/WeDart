/**
 * What a dartboard can and cannot produce, for validating X01 input.
 */

/** Every score a single dart can make (miss excluded). */
const SINGLE_DART_SCORES: number[] = (() => {
  const values = new Set<number>([25, 50]);
  for (let n = 1; n <= 20; n++) {
    values.add(n);
    values.add(n * 2);
    values.add(n * 3);
  }
  return [...values];
})();

/** Darts that may end a leg: doubles and the bull with double out, anything otherwise. */
const finishingDarts = (doubleOut: boolean): number[] =>
  doubleOut
    ? [...Array.from({ length: 20 }, (_, i) => (i + 1) * 2), 50]
    : SINGLE_DART_SCORES;

/** Totals reachable with up to `darts` darts (misses allowed). */
const reachableWith = (darts: number): Set<number> => {
  let totals = new Set<number>([0]);
  for (let d = 0; d < darts; d++) {
    const next = new Set<number>(totals);
    for (const t of totals) for (const v of SINGLE_DART_SCORES) next.add(t + v);
    totals = next;
  }
  return totals;
};

const UP_TO_TWO = reachableWith(2);
const UP_TO_THREE = reachableWith(3);

/** True if three darts can score exactly this (0–180, excluding 163, 179 …). */
export const isValidVisitScore = (score: number): boolean =>
  Number.isInteger(score) && UP_TO_THREE.has(score);

/**
 * Fewest darts that can check out exactly `score`, or null if it cannot be
 * finished in one visit (e.g. 159 or 169 with double out).
 */
export const minCheckoutDarts = (
  score: number,
  doubleOut: boolean
): 1 | 2 | 3 | null => {
  const finishers = finishingDarts(doubleOut);
  const reachableBefore = [new Set([0]), reachableWith(1), UP_TO_TWO];
  for (const darts of [1, 2, 3] as const) {
    const before = reachableBefore[darts - 1];
    if (finishers.some((f) => before.has(score - f))) return darts;
  }
  return null;
};
