import { roomDoors } from './doors';
import { getTheme } from './themes';
import { COIN_KINDS, treasureGoldValue } from './treasureBuilder';
import { ABILITY_NAMES } from '../creation/monsterBuilder';
import type {
  AreaContent,
  Dungeon,
  DungeonTrap,
  DungeonTreasure,
  PlannedEncounter,
} from '../../types';

export const encounterSummary = (encounter: PlannedEncounter): string =>
  encounter.monsters.map(monster => `${monster.count} × ${monster.name}`).join(', ') ||
  'No creatures';

export function encounterToText(encounter: PlannedEncounter): string {
  const monsters = encounter.monsters
    .map(monster => `- ${monster.count} × ${monster.name} (CR ${monster.cr}, ${monster.source})`)
    .join('\n');
  return [monsters, encounter.tactics && `Tactics: ${encounter.tactics}`]
    .filter(Boolean)
    .join('\n');
}

export function trapToText(trap: DungeonTrap): string {
  return [
    `${trap.name} (${trap.severity})`,
    `Trigger: ${trap.trigger}`,
    `Effect: ${trap.effect}`,
    `Save: DC ${trap.saveDc} ${ABILITY_NAMES[trap.saveAbility]}, ${trap.damage} ${
      trap.damageType
    } damage`,
    `Detect (DC ${trap.detectDc}): ${trap.detection}`,
    `Disable (DC ${trap.disableDc}): ${trap.countermeasure}`,
  ].join('\n');
}

export function treasureToText(treasure: DungeonTreasure): string {
  const coins = COIN_KINDS.filter(kind => treasure.coins[kind])
    .map(kind => `${treasure.coins[kind]} ${kind}`)
    .join(', ');
  return [
    treasure.container,
    coins && `Coins: ${coins} (about ${treasureGoldValue(treasure)} gp)`,
    treasure.valuables,
    ...treasure.items.map(item => `${item.name} (${item.rarity}, ${item.source})`),
  ]
    .filter(Boolean)
    .join('\n');
}

const contentToText = (content: AreaContent): string[] => [
  content.encounter ? `Encounter:\n${encounterToText(content.encounter)}` : '',
  content.trap ? `Trap: ${trapToText(content.trap)}` : '',
  content.treasure ? `Treasure: ${treasureToText(content.treasure)}` : '',
];

export function exitsToText(dungeon: Dungeon, roomId: string): string {
  return roomDoors(dungeon, roomId)
    .map(
      ({ letter, wall, corridor, other }) =>
        `- ${letter}${wall ? ` (${wall} wall)` : ''}: ${corridor.door} to room ${other.number}`
    )
    .join('\n');
}

export function dungeonToText(dungeon: Dungeon): string {
  const roomNumber = new Map(dungeon.rooms.map(room => [room.id, room.number]));
  const { overview } = dungeon;
  const sections = [
    `# ${dungeon.name}`,
    `${getTheme(dungeon.theme).label} for ${dungeon.options.partySize} characters of level ${
      dungeon.options.partyLevel
    }`,
    `Hook: ${overview.hook}\nHistory: ${overview.history}\n${overview.atmosphere}`,
    ...(overview.wandering.length
      ? [
          '## Wandering monsters',
          ...overview.wandering.map(
            (encounter, index) => `${index + 1}.\n${encounterToText(encounter)}`
          ),
        ]
      : []),
    '## Rooms',
    ...dungeon.rooms.map(room =>
      [
        `### ${room.number}. ${room.name}`,
        room.description,
        room.features,
        room.special,
        room.notes && `Notes: ${room.notes}`,
        exitsToText(dungeon, room.id) && `Exits:\n${exitsToText(dungeon, room.id)}`,
        ...contentToText(room),
      ]
        .filter(Boolean)
        .join('\n')
    ),
    '## Corridors',
    ...dungeon.corridors.map(corridor =>
      [
        `### Room ${roomNumber.get(corridor.from)} to room ${roomNumber.get(corridor.to)}`,
        corridor.description,
        `Door: ${corridor.door}`,
        corridor.notes && `Notes: ${corridor.notes}`,
        ...contentToText(corridor),
      ]
        .filter(Boolean)
        .join('\n')
    ),
  ];
  return sections.join('\n\n');
}
