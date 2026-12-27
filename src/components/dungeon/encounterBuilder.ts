import { CR_TO_XP } from '../../constants';
import { chance, pick, rollInt, type Rng } from './random';
import type {
  EncounterDifficulty,
  Monster,
  PartyProfile,
  PlannedEncounter,
  PlannedMonster,
} from '../../types';

export const DIFFICULTIES: EncounterDifficulty[] = ['low', 'moderate', 'high', 'deadly'];

// XP budget per character (low, moderate, high) from the 2024 SRD 5.2.
const XP_PER_CHARACTER: [number, number, number][] = [
  [50, 75, 100],
  [100, 150, 200],
  [150, 225, 400],
  [250, 375, 500],
  [500, 750, 1100],
  [600, 1000, 1400],
  [750, 1300, 1700],
  [1000, 1700, 2100],
  [1300, 2000, 2600],
  [1600, 2300, 3100],
  [1900, 2900, 4100],
  [2200, 3700, 4700],
  [2600, 4200, 5400],
  [2900, 4900, 6200],
  [3300, 5400, 7800],
  [3800, 6100, 9800],
  [4500, 7200, 11700],
  [5000, 8700, 14200],
  [5500, 10700, 17200],
  [6400, 13200, 22000],
];

const TACTICS = [
  'They wait in ambush and strike when the party is spread out.',
  'The strongest holds the front while the others try to flank.',
  'They fight until half are down, then try to bargain or flee.',
  'They focus on anyone who looks like a spellcaster.',
  'They use the terrain for cover and force the party into narrow spaces.',
  'They are arguing among themselves and can be surprised or talked down.',
  'One tries to raise the alarm while the rest delay the party.',
  'They are wounded and desperate, and will not be taken alive.',
  'They defend one spot fiercely but will not chase beyond it.',
  'They try to drag a victim away and retreat.',
  'They are asleep, apart from one very bored lookout.',
  'They are eating, and weapons are a few paces out of reach.',
  'They are searching the room for something and have not found it.',
  'They pretend to be helpless until the party comes close.',
  'They attack from above and drop down once the party is committed.',
  'They put out the lights first and rely on their other senses.',
  'They circle and probe, testing for the weakest member.',
  'They demand a toll and only fight if refused.',
  'They fight recklessly, ignoring their own safety.',
  'They fall back to a second position where help is waiting.',
  'They target whoever is carrying something shiny.',
  'They are gambling and suspect the newcomers are cheats.',
  'They are performing a rite and lash out if it is interrupted.',
  'They are fleeing something deeper in and see the party as an obstacle.',
  'They try to separate the party with doors, fire or falling debris.',
  'Their leader watches from the back and sends the others in first.',
  'They go for the healer as soon as one is revealed.',
  'They will change sides for food, coin or a better offer.',
  'They guard a sleeping superior and fight as quietly as they can.',
  'They rush at once and try to overwhelm before a plan can form.',
];

export type MonsterCandidate = {
  name: string;
  source: string;
  type: string;
  cr: string;
  xp: number;
  environment: string[];
};

export type EncounterStyle = 'solo' | 'pair' | 'boss' | 'elite' | 'group' | 'horde';

export type EncounterRequest = {
  pool: MonsterCandidate[];
  party: PartyProfile;
  difficulty: EncounterDifficulty;
  /** Empty allows any creature type. */
  creatureTypes?: string[];
  environments?: string[];
  style?: EncounterStyle;
  /** Kept as they are; the rest of the budget is filled around them. */
  keep?: PlannedMonster[];
  /** Monster names already used nearby, usually passed over for something new. */
  avoid?: string[];
};

export function monsterTypeName(type: Monster['type'] | undefined): string {
  if (typeof type === 'string') return type.toLowerCase();
  const inner: unknown = type?.type;
  return typeof inner === 'string' ? inner.toLowerCase() : '';
}

export const monsterCr = (monster: Monster): string | undefined =>
  typeof monster.cr === 'string' ? monster.cr : monster.cr?.cr;

export const monsterKey = (monster: { name: string; source: string }): string =>
  `${monster.name} (${monster.source})`;

/** Monsters that can be placed at random: rated, not a named NPC, one per name. */
export function buildMonsterPool(monsters: Monster[]): MonsterCandidate[] {
  const byName = new Map<string, MonsterCandidate>();
  for (const monster of monsters) {
    const cr = monsterCr(monster);
    const xp = cr === undefined ? undefined : CR_TO_XP[cr];
    if (cr === undefined || xp === undefined || monster.isNpc) continue;
    byName.set(monster.name, {
      name: monster.name,
      source: monster.source,
      type: monsterTypeName(monster.type),
      cr,
      xp,
      environment: monster.environment ?? [],
    });
  }
  return [...byName.values()];
}

export function xpBudget(party: PartyProfile, difficulty: EncounterDifficulty): number {
  const level = Math.min(20, Math.max(1, Math.round(party.level) || 1));
  const [low, moderate, high] = XP_PER_CHARACTER[level - 1]!;
  const perCharacter = { low, moderate, high, deadly: Math.round(high * 1.5) }[difficulty];
  return perCharacter * Math.max(1, party.size || 1);
}

export const encounterXp = (monsters: PlannedMonster[]): number =>
  monsters.reduce((total, monster) => total + (CR_TO_XP[monster.cr] ?? 0) * monster.count, 0);

export function rateEncounter(xp: number, party: PartyProfile): EncounterDifficulty | 'none' {
  if (xp <= 0) return 'none';
  if (xp <= xpBudget(party, 'low')) return 'low';
  if (xp <= xpBudget(party, 'moderate')) return 'moderate';
  if (xp <= xpBudget(party, 'high')) return 'high';
  return 'deadly';
}

function pickNear(
  candidates: MonsterCandidate[],
  target: number,
  environments: string[],
  avoid: string[],
  rng: Rng
): MonsterCandidate | undefined {
  const affordable = candidates.filter(candidate => candidate.xp <= target);
  if (!affordable.length) return undefined;
  const best = affordable.reduce((max, candidate) => Math.max(max, candidate.xp), 0);
  let band = affordable.filter(candidate => candidate.xp >= best * 0.4);
  const fresh = band.filter(candidate => !avoid.includes(candidate.name));
  if (fresh.length && chance(0.85, rng)) band = fresh;
  const local = band.filter(candidate =>
    candidate.environment.some(environment => environments.includes(environment))
  );
  return pick(local.length && chance(0.7, rng) ? local : band, rng);
}

function addMonster(list: PlannedMonster[], candidate: MonsterCandidate, count: number) {
  const existing = list.find(
    monster => monster.name === candidate.name && monster.source === candidate.source
  );
  if (existing) existing.count += count;
  else list.push({ name: candidate.name, source: candidate.source, cr: candidate.cr, count });
}

export function generateEncounter(
  request: EncounterRequest,
  rng: Rng = Math.random
): PlannedEncounter {
  const { pool, party, difficulty, environments = [], keep = [], avoid = [] } = request;
  const types = (request.creatureTypes ?? []).map(type => type.toLowerCase());
  const candidates = types.length ? pool.filter(item => types.includes(item.type)) : pool;

  const monsters: PlannedMonster[] = keep.map(monster => ({ ...monster }));
  const budget = xpBudget(party, difficulty);
  let remaining = budget - encounterXp(monsters);
  const style =
    request.style ??
    pick<EncounterStyle>(['solo', 'pair', 'boss', 'elite', 'group', 'group', 'horde'], rng);
  const total = () => monsters.reduce((sum, monster) => sum + monster.count, 0);

  const add = (target: number, maxCount: number) => {
    const taken = [...avoid, ...monsters.map(monster => monster.name)];
    const candidate = pickNear(candidates, Math.min(target, remaining), environments, taken, rng);
    if (!candidate) return false;
    const count = Math.max(1, Math.min(maxCount, Math.floor(remaining / candidate.xp)));
    addMonster(monsters, candidate, count);
    remaining -= candidate.xp * count;
    return true;
  };

  if (!keep.length) {
    if (style === 'solo') add(remaining, 1);
    else if (style === 'pair') add(remaining / 2, 2);
    else if (style === 'boss') {
      add(remaining * 0.6, 1);
      add(remaining / 3, 8);
    } else if (style === 'elite') {
      add(remaining * 0.4, 1);
      add(remaining / 2, 1);
      add(remaining / 3, 4);
    } else if (style === 'group') {
      add(remaining / rollInt(2, 4, rng), rollInt(2, 3, rng));
    } else {
      add(remaining / 6, Math.min(12, party.size * 3));
    }
  }

  // Top up so the encounter lands reasonably close to the requested difficulty.
  if (style !== 'solo' || keep.length) {
    for (let attempt = 0; attempt < 3 && remaining > budget * 0.3; attempt++) {
      if (total() >= 12 || !add(remaining, 12 - total())) break;
    }
  }

  // Nothing affordable: allow the weakest match if it is not wildly over budget.
  if (!monsters.length && candidates.length) {
    const weakest = candidates.reduce((min, item) => (item.xp < min.xp ? item : min));
    if (weakest.xp <= budget * 2) addMonster(monsters, weakest, 1);
  }

  return { monsters, tactics: pick(TACTICS, rng) };
}
