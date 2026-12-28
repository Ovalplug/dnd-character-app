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

function pickUnusedPurpose(theme: DungeonTheme, usedPurposes: string[], rng: Rng): string {
  const themed = theme.purposes.filter(purpose => !usedPurposes.includes(purpose));

  const common = COMMON_PURPOSES.filter(purpose => !usedPurposes.includes(purpose));

  // Prefer themed purposes, but use common ones when necessary.
  const source = chance(0.75, rng) ? themed : common;
  const alternate = source === themed ? common : themed;

  if (source.length) return pick(source, rng);
  if (alternate.length) return pick(alternate, rng);

  // Only repeat once every available purpose has been used.
  return pick([...theme.purposes, ...COMMON_PURPOSES], rng);
}

function pickUnique<T>(source: T[], count: number, rng: Rng): T[] {
  if (!source.length || count <= 0) return [];

  return pickMany([...new Set(source)], Math.min(count, new Set(source).size), rng);
}

function buildRoomName(purpose: string, noun: string, role: RoomRole, rng: Rng): string {
  if (role === 'entrance') {
    return pick(
      [
        `${noun} entrance`,
        `Threshold of the ${noun}`,
        `The ${pick(EPITHETS, rng)} gate`,
        `The approach to ${noun}`,
      ],
      rng
    );
  }

  if (role === 'boss') {
    return pick(
      [
        `Heart of the ${noun}`,
        `Throne of ${pick(EPONYMS, rng)}`,
        `The ${pick(EPITHETS, rng)} sanctum`,
        `The ${noun} of the final oath`,
        `The ${pick(EPONYMS, rng)} chamber`,
      ],
      rng
    );
  }

  return pick(
    [
      `${pick(EPITHETS, rng)} ${purpose.toLowerCase()}`,
      `${purpose} of ${pick(EPONYMS, rng)}`,
      `The ${pick(EPITHETS, rng)} ${purpose.toLowerCase()}`,
      purpose,
      `${noun} ${purpose.toLowerCase()}`,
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
  // ------------------------------------------------
  // PURPOSE
  // ------------------------------------------------

  const purpose =
    role === 'entrance'
      ? 'Entrance'
      : role === 'boss'
      ? 'Inner sanctum'
      : pickUnusedPurpose(theme, usedPurposes, rng);

  // ------------------------------------------------
  // NAME
  // ------------------------------------------------

  const noun = pick(theme.nouns, rng);

  const name = buildRoomName(purpose, noun, role, rng);

  // ------------------------------------------------
  // OPENING DESCRIPTION
  // ------------------------------------------------

  let opening: string;

  if (role === 'entrance') {
    opening = pick(
      [
        `The entrance opens into the ${theme.label.toLowerCase()}.`,
        `A passage leads into the depths of the ${noun}.`,
        `The entrance is marked by signs of long-forgotten activity.`,
        `The way inside opens before you, revealing the ${noun}.`,
      ],
      rng
    );
  } else if (role === 'boss') {
    opening = pick(
      [
        'This is plainly the most important chamber in the place.',
        'Everything in the dungeon seems to lead here.',
        'The scale of this chamber dwarfs everything before it.',
        'Whoever rules here has been expecting visitors.',
        'The chamber feels deliberately designed to impress and intimidate.',
        'There is something unmistakably ancient about this place.',
      ],
      rng
    );
  } else {
    opening = pick(chance(0.75, rng) ? theme.descriptions : COMMON_DESCRIPTIONS, rng);
  }

  // ------------------------------------------------
  // ATMOSPHERE
  // ------------------------------------------------

  const atmosphereOptions = [
    `You hear ${pick(theme.sounds, rng)}.`,
    `The air smells of ${pick(theme.smells, rng)}.`,
    `The only light comes from ${pick(theme.sights, rng)}.`,
  ];

  // Entrances already establish their visual surroundings.
  if (role === 'entrance') {
    atmosphereOptions.splice(2, 1);
  }

  const atmosphere = pick(atmosphereOptions, rng);

  // Occasionally add another sensory detail.
  const extraAtmosphere = chance(0.35, rng)
    ? pick(
        [
          `Nearby, ${pick(theme.sights, rng)}.`,
          `Somewhere nearby, ${pick(theme.sounds, rng)}.`,
          `A faint smell of ${pick(theme.smells, rng)} lingers in the air.`,
        ],
        rng
      )
    : '';

  // ------------------------------------------------
  // MAIN FEATURES
  // ------------------------------------------------

  let themedFeatureCount: number;

  if (role === 'entrance') {
    themedFeatureCount = rollInt(1, 2, rng);
  } else if (role === 'boss') {
    themedFeatureCount = rollInt(3, 4, rng);
  } else {
    themedFeatureCount = rollInt(1, 3, rng);
  }

  const themedFeatures = pickUnique(theme.features, themedFeatureCount, rng);

  // ------------------------------------------------
  // GENERAL FEATURES
  // ------------------------------------------------

  const generalFeatures: string[] = [];

  if (role === 'entrance') {
    if (chance(0.35, rng)) {
      generalFeatures.push(...pickUnique(COMMON_FEATURES, 1, rng));
    }
  } else if (role === 'boss') {
    if (chance(0.8, rng)) {
      generalFeatures.push(...pickUnique(COMMON_FEATURES, 1, rng));
    }
  } else {
    if (chance(0.65, rng)) {
      generalFeatures.push(...pickUnique(COMMON_FEATURES, 1, rng));
    }

    // Occasionally add another unusual detail.
    if (chance(0.2, rng)) {
      generalFeatures.push(...pickUnique(COMMON_FEATURES, 1, rng));
    }
  }

  // ------------------------------------------------
  // SPECIAL ROOM DETAILS
  // ------------------------------------------------

  const specialDetails: string[] = [];

  if (role === 'entrance') {
    if (chance(0.4, rng)) {
      specialDetails.push(
        pick(
          [
            'Signs of previous visitors can be found near the entrance.',
            'The entrance shows signs of recent disturbance.',
            'Something has scratched marks into the stone around the doorway.',
            'The remains of an old camp lie nearby.',
            'The entrance has been deliberately concealed from the outside.',
          ],
          rng
        )
      );
    }
  }

  if (role === 'boss') {
    specialDetails.push(
      pick(
        [
          'The chamber bears clear signs of its ruler.',
          'The walls are decorated with trophies and symbols of power.',
          'The floor has been cleared to provide an unobstructed view of the chamber.',
          'A raised platform dominates the centre of the room.',
          'The chamber has been prepared for an important visitor.',
        ],
        rng
      )
    );
  }

  // ------------------------------------------------
  // FINAL RESULT
  // ------------------------------------------------

  const description = [opening, atmosphere, extraAtmosphere, ...specialDetails]
    .filter(Boolean)
    .join(' ');

  const features = [...themedFeatures, ...generalFeatures];

  return {
    name,
    purpose,
    description,
    features: features.join('\n'),
  };
}

export function generateCorridorDetails(
  theme: DungeonTheme,
  rng: Rng = Math.random
): Pick<DungeonCorridor, 'description' | 'door'> {
  return { description: pick(theme.corridors, rng), door: pick(theme.doors, rng) };
}
