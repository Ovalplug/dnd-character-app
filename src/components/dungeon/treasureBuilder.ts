import { levelTier } from './trapBuilder';
import { chance, pick, pickMany, rollInt, type Rng } from './random';
import type { CoinKind, DungeonTreasure, Item, TreasureItem, TreasureSize } from '../../types';

export const TREASURE_SIZES: TreasureSize[] = ['pouch', 'cache', 'hoard'];
export const COIN_KINDS: CoinKind[] = ['cp', 'sp', 'gp', 'pp'];

const CONTAINERS: Record<TreasureSize, string[]> = {
  pouch: [
    'A leather pouch on a corpse',
    'A loose brick hiding a cloth bundle',
    'A cracked clay jar',
  ],
  cache: [
    'An iron-banded chest',
    'A locked strongbox under the floor',
    'A rotting wardrobe with a false back',
  ],
  hoard: [
    'A heap of coins and relics on a dais',
    'A sealed vault with three coffers',
    'A great stone coffer',
  ],
};

const VALUABLES = [
  [
    'Carved bone dice',
    'Silver hand mirror',
    'Polished agate',
    'Embroidered silk scarf',
    'Copper censer',
  ],
  ['Gold signet ring', 'Moonstone pendant', 'Ivory chess set', 'Silver ewer', 'Amber idol'],
  ['Emerald brooch', 'Gold circlet', 'Platinum reliquary', 'Black pearl', 'Jade dragon'],
  ['Star sapphire', 'Jewelled war mask', 'Mithral sceptre', 'Flawless diamond', 'Ruby crown'],
];
const VALUABLE_WORTH = [10, 100, 750, 3000];

// Gold per tier for a cache; pouches are smaller and hoards much larger.
const GOLD_BASE = [60, 350, 2200, 12000];
const SIZE_SCALE: Record<TreasureSize, number> = { pouch: 0.25, cache: 1, hoard: 5 };

const RARITY_BY_TIER: [string, string][] = [
  ['common', 'uncommon'],
  ['uncommon', 'rare'],
  ['rare', 'very rare'],
  ['very rare', 'legendary'],
];

export function generateTreasure(
  level: number,
  size: TreasureSize = 'cache',
  items: Item[] = [],
  rng: Rng = Math.random
): DungeonTreasure {
  const tier = levelTier(level);
  const gold = Math.round(GOLD_BASE[tier]! * SIZE_SCALE[size] * (0.5 + rng()));
  const coins: Record<CoinKind, number> = {
    cp: rollInt(5, 100, rng),
    sp: rollInt(5, 80, rng),
    gp: gold,
    pp: tier >= 2 && size !== 'pouch' ? Math.round(gold / 100) : 0,
  };

  const valuableCount = size === 'hoard' ? rollInt(2, 5, rng) : size === 'cache' ? 1 : 0;
  const valuables = pickMany(VALUABLES[tier]!, valuableCount, rng)
    .map(name => `${name} (${Math.round(VALUABLE_WORTH[tier]! * (0.5 + rng()))} gp)`)
    .join('\n');

  const itemCount =
    size === 'hoard' ? rollInt(2, 3, rng) : chance(size === 'cache' ? 0.5 : 0.15, rng) ? 1 : 0;

  return {
    container: pick(CONTAINERS[size], rng),
    coins,
    valuables,
    items: pickItems(items, RARITY_BY_TIER[tier]!, itemCount, rng),
  };
}

function pickItems(
  items: Item[],
  rarities: [string, string],
  count: number,
  rng: Rng
): TreasureItem[] {
  if (!count) return [];
  const byRarity = rarities.map(rarity =>
    items.filter(item => item.rarity?.toLowerCase() === rarity)
  );
  const chosen: TreasureItem[] = [];
  for (let i = 0; i < count; i++) {
    // The lower rarity of the tier turns up three times as often.
    const preferred = byRarity[chance(0.75, rng) ? 0 : 1]!;
    const options = preferred.length ? preferred : byRarity.flat();
    if (!options.length) break;
    const item = pick(options, rng);
    chosen.push({ name: item.name, source: item.source, rarity: item.rarity!.toLowerCase() });
  }
  return chosen;
}

export const treasureGoldValue = (treasure: DungeonTreasure): number =>
  Math.round(
    (treasure.coins.cp || 0) / 100 +
      (treasure.coins.sp || 0) / 10 +
      (treasure.coins.gp || 0) +
      (treasure.coins.pp || 0) * 10
  );
