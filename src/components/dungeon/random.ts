export type Rng = () => number;

export const rollInt = (min: number, max: number, rng: Rng): number =>
  min + Math.floor(rng() * (max - min + 1));

export const pick = <T>(values: readonly T[], rng: Rng): T =>
  values[Math.floor(rng() * values.length)] as T;

export const chance = (probability: number, rng: Rng): boolean => rng() < probability;

export function shuffle<T>(values: readonly T[], rng: Rng): T[] {
  const copy = [...values];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j] as T, copy[i] as T];
  }
  return copy;
}

export const pickMany = <T>(values: readonly T[], count: number, rng: Rng): T[] =>
  shuffle(values, rng).slice(0, count);
