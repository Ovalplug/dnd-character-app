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
    'A boot stuffed under a cot',
    'A tin box in a rat’s nest',
    'A hollow candlestick',
    'A knotted stocking hung from a nail',
    'The lining of a discarded coat',
    'A hollowed-out book',
    'A bird’s nest high on a ledge',
    'A soup pot with a false bottom',
    'A bundle tied beneath a table',
  ],
  cache: [
    'An iron-banded chest',
    'A locked strongbox under the floor',
    'A rotting wardrobe with a false back',
    'A coffer bricked into the wall',
    'A barrel with a second lid inside',
    'A saddlebag beside a long-dead mule',
    'A reliquary on a high shelf',
    'A sunken crate at the bottom of a pool',
    'A desk with a sprung drawer',
    'A stone urn sealed with wax',
    'A sack dropped by a fleeing thief',
    'A cabinet guarded by a cheap lock',
  ],
  hoard: [
    'A heap of coins and relics on a dais',
    'A sealed vault with three coffers',
    'A great stone coffer',
    'Racks of treasure behind an iron gate',
    'A sarcophagus filled with coin instead of a body',
    'A dry cistern knee-deep in silver',
    'A royal wagon abandoned whole',
    'Alcoves of offerings stacked by age',
    'A ship’s strongroom wedged in the rock',
    'A nest built from gold and gems',
    'A counting house with full ledgers and fuller shelves',
    'A hidden chamber behind a swinging statue',
  ],
};

const VALUABLES = [
  [
    'Carved bone dice',
    'Silver hand mirror',
    'Polished agate',
    'Embroidered silk scarf',
    'Copper censer',
    'Small turquoise',
    'Pewter drinking horn',
    'Tiger eye stone',
    'Brass spyglass',
    'Painted miniature',
    'Ivory comb',
    'Lapis bead necklace',
    'Carved soapstone frog',
    'Silk prayer flag',
    'Malachite inkwell',
  ],
  [
    'Gold signet ring',
    'Moonstone pendant',
    'Ivory chess set',
    'Silver ewer',
    'Amber idol',
    'Garnet brooch',
    'Velvet tapestry',
    'Bloodstone seal',
    'Silver-chased dagger sheath',
    'Pearl earrings',
    'Carved jade cup',
    'Gilded music box',
    'Onyx cameo',
    'Gold-threaded cloak',
    'Crystal decanter',
  ],
  [
    'Emerald brooch',
    'Gold circlet',
    'Platinum reliquary',
    'Black pearl',
    'Jade dragon',
    'Blue sapphire',
    'Gold funeral mask',
    'Jewelled orrery',
    'Fire opal',
    'Electrum chalice set with garnets',
    'Painting by a long-dead master',
    'Illuminated psalter',
    'Golden drinking bowl',
    'Topaz tiara',
    'Obsidian and gold statuette',
  ],
  [
    'Star sapphire',
    'Jewelled war mask',
    'Mithral sceptre',
    'Flawless diamond',
    'Ruby crown',
    'Black opal the size of an egg',
    'Imperial regalia',
    'Jacinth signet',
    'Solid gold idol',
    'Dragon-bone throne ornament',
    'Emerald the size of a fist',
    'Platinum astrolabe',
    'Royal star ruby',
    'Adamantine coronet',
    'Celestial harp strung with silver',
  ],
];
const VALUABLE_WORTH = [10, 100, 750, 3000];

/** Worthless curiosities that hint at a story. */
export const TRINKETS = [
  'A key with no matching lock',
  'A glass eye that is always warm',
  'A love letter, never sent',
  'A tin soldier missing its head',
  'A tooth on a silver chain',
  'A map of a place that does not exist',
  'A dried flower pressed between coins',
  'A compass that points to the owner’s home',
  'A pair of dice that only roll sevens',
  'A tiny bell with no clapper that still rings',
  'A list of names, all but one crossed out',
  'A wooden whistle carved like a bird',
  'A jar holding a single preserved moth',
  'A wedding band cut in two',
  'A deck of cards with one extra suit',
  'A child’s drawing of this very dungeon',
  'A stone that hums near water',
  'A locket with a portrait of one of the party’s lookalikes',
  'A bundle of feathers tied with red thread',
  'An invitation to an event next year',
  'A thimble full of black sand',
  'A button from a uniform of a forgotten army',
  'A recipe for a very good stew',
  'A chess piece from a set found elsewhere',
];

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
  const lines = pickMany(VALUABLES[tier]!, valuableCount, rng).map(
    name => `${name} (${Math.round(VALUABLE_WORTH[tier]! * (0.5 + rng()))} gp)`
  );
  if (chance(0.45, rng)) lines.push(pick(TRINKETS, rng));
  const valuables = lines.join('\n');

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
