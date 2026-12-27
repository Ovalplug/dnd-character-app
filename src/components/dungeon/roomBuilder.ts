import { chance, pick, pickMany, rollInt, type Rng } from './random';
import { COMMON_DESCRIPTIONS, COMMON_FEATURES, COMMON_PURPOSES, type DungeonTheme } from './themes';
import type { DoorKind, DungeonCorridor, DungeonRoom, RoomRole } from '../../types';

export const DOOR_KINDS: DoorKind[] = [
  'open',
  'curtain',
  'wooden',
  'iron',
  'stone',
  'portcullis',
  'barred',
  'locked',
  'stuck',
  'arcane',
  'secret',
];

const EPITHETS = [
  'Sunken',
  'Forsaken',
  'Whispering',
  'Ashen',
  'Hollow',
  'Drowned',
  'Shattered',
  'Silent',
  'Crimson',
  'Forgotten',
  'Weeping',
  'Gilded',
  'Blackened',
  'Howling',
  'Sleeping',
  'Broken',
  'Pale',
  'Emerald',
  'Ivory',
  'Cursed',
  'Echoing',
  'Frozen',
  'Smouldering',
  'Buried',
  'Veiled',
  'Iron',
  'Thorned',
  'Last',
  'Sunless',
  'Nameless',
  'Moonlit',
  'Rusted',
];
const EPONYMS = [
  'Vhalor',
  'the Pale King',
  'Ithra',
  'Old Morrow',
  'the Nine',
  'Kazimir',
  'Seld',
  'the Widow Queen',
  'Ormund',
  'Saint Aldane',
  'the Red Abbot',
  'Nhalia',
  'Brother Corvus',
  'the Twin Sisters',
  'Harrowgate',
  'Zereth',
  'the Hollow Crown',
  'Mother Sedge',
  'Ulfgar',
  'the Lantern Man',
  'Yssara',
  'the Drowned Bell',
  'Castellan Voss',
  'the Seventh Seal',
];

export type RoomDetails = Pick<DungeonRoom, 'name' | 'purpose' | 'description' | 'features'>;

export function generateDungeonName(theme: DungeonTheme, rng: Rng = Math.random): string {
  const noun = pick(theme.nouns, rng);
  return pick(
    [
      `The ${pick(EPITHETS, rng)} ${noun}`,
      `The ${noun} of ${pick(EPONYMS, rng)}`,
      `${pick(EPONYMS, rng).replace(/^the /, 'The ')}’s ${noun}`,
      `The ${noun} of the ${pick(EPITHETS, rng)} ${pick(
        ['Eye', 'Hand', 'Flame', 'Crown', 'Oath', 'Moon', 'Serpent', 'Star'],
        rng
      )}`,
    ],
    rng
  );
}

export function generateRoomDetails(
  theme: DungeonTheme,
  role: RoomRole = 'normal',
  rng: Rng = Math.random,
  usedPurposes: string[] = []
): RoomDetails {
  // Mostly rooms that belong to the theme, with some that could be anywhere.
  const source = chance(0.75, rng) ? theme.purposes : COMMON_PURPOSES;
  const unused = source.filter(purpose => !usedPurposes.includes(purpose));
  const purpose =
    role === 'entrance'
      ? 'Entrance'
      : role === 'boss'
      ? 'Inner sanctum'
      : pick(unused.length ? unused : source, rng);
  const noun = pick(theme.nouns, rng);
  const name =
    role === 'entrance'
      ? pick(
          [`${noun} entrance`, `Threshold of the ${noun}`, `The ${pick(EPITHETS, rng)} gate`],
          rng
        )
      : role === 'boss'
      ? pick(
          [
            `Heart of the ${noun}`,
            `Throne of ${pick(EPONYMS, rng)}`,
            `The ${pick(EPITHETS, rng)} sanctum`,
          ],
          rng
        )
      : pick(
          [
            `${pick(EPITHETS, rng)} ${purpose.toLowerCase()}`,
            `${purpose} of ${pick(EPONYMS, rng)}`,
            `The ${pick(EPITHETS, rng)} ${purpose.toLowerCase()}`,
            purpose,
          ],
          rng
        );

  const opening =
    role === 'entrance'
      ? `The way in opens here, lit by ${pick(theme.sights, rng)}.`
      : role === 'boss'
      ? pick(
          [
            'This is plainly the most important chamber in the place.',
            'Everything in the dungeon seems to lead here.',
            'The scale of this chamber dwarfs everything before it.',
            'Whoever rules here has been expecting visitors.',
          ],
          rng
        )
      : pick(chance(0.65, rng) ? theme.descriptions : COMMON_DESCRIPTIONS, rng);
  // The entrance already mentions its light.
  const senses = [
    `You hear ${pick(theme.sounds, rng)}.`,
    `The air smells of ${pick(theme.smells, rng)}.`,
  ];
  if (role !== 'entrance') senses.push(`The only light is ${pick(theme.sights, rng)}.`);
  const sense = pick(senses, rng);

  const themed = pickMany(theme.features, rollInt(1, 3, rng), rng);
  const general = chance(0.6, rng) ? pickMany(COMMON_FEATURES, 1, rng) : [];

  return {
    name,
    purpose,
    description: `${opening} ${sense}`,
    features: [...themed, ...general].join('\n'),
  };
}

export function generateCorridorDetails(
  theme: DungeonTheme,
  rng: Rng = Math.random
): Pick<DungeonCorridor, 'description' | 'door'> {
  return { description: pick(theme.corridors, rng), door: pick(theme.doors, rng) };
}
