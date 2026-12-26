import { chance, pick, pickMany, rollInt, type Rng } from './random';
import type { DungeonTheme } from './themes';
import type { DoorKind, DungeonCorridor, DungeonRoom, RoomRole } from '../../types';

export const DOOR_KINDS: DoorKind[] = [
  'open',
  'wooden',
  'iron',
  'stone',
  'portcullis',
  'locked',
  'stuck',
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
];
const EPONYMS = ['Vhalor', 'the Pale King', 'Ithra', 'Old Morrow', 'the Nine', 'Kazimir', 'Seld'];

export type RoomDetails = Pick<DungeonRoom, 'name' | 'purpose' | 'description' | 'features'>;

export const generateDungeonName = (theme: DungeonTheme, rng: Rng = Math.random): string =>
  chance(0.5, rng)
    ? `The ${pick(EPITHETS, rng)} ${theme.noun}`
    : `${theme.noun} of ${pick(EPONYMS, rng)}`;

export function generateRoomDetails(
  theme: DungeonTheme,
  role: RoomRole = 'normal',
  rng: Rng = Math.random,
  usedPurposes: string[] = []
): RoomDetails {
  const unused = theme.purposes.filter(purpose => !usedPurposes.includes(purpose));
  const purpose =
    role === 'entrance'
      ? 'Entrance'
      : role === 'boss'
      ? 'Inner sanctum'
      : pick(unused.length ? unused : theme.purposes, rng);
  const name =
    role === 'entrance'
      ? `${theme.noun} entrance`
      : role === 'boss'
      ? `Heart of the ${theme.noun.toLowerCase()}`
      : `${pick(EPITHETS, rng)} ${purpose.toLowerCase()}`;

  const opening =
    role === 'entrance'
      ? `The way in opens here, lit by ${pick(theme.sights, rng)}.`
      : role === 'boss'
      ? 'This is plainly the most important chamber in the place.'
      : pick(theme.descriptions, rng);
  const sense = chance(0.5, rng)
    ? `You hear ${pick(theme.sounds, rng)}.`
    : `The air smells of ${pick(theme.smells, rng)}.`;

  return {
    name,
    purpose,
    description: `${opening} ${sense}`,
    features: pickMany(theme.features, rollInt(1, 3, rng), rng).join('\n'),
  };
}

export function generateCorridorDetails(
  theme: DungeonTheme,
  rng: Rng = Math.random
): Pick<DungeonCorridor, 'description' | 'door'> {
  return { description: pick(theme.corridors, rng), door: pick(theme.doors, rng) };
}
