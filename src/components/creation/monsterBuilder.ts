import { v4 as uuidv4 } from 'uuid';
import { SKILL_ABILITY } from '../../constants';
import type {
  CreatureSpeed,
  Entries,
  Entry,
  EntryItem,
  Monster,
  MonsterAc,
  MonsterSpell,
  MonsterSpellBreakdown,
  MonsterSpellcasting,
  MonsterType,
  SavingThrow,
  SkillChoice,
} from '../../types';

export type AbilityKey = SavingThrow;
export const ABILITY_KEYS: AbilityKey[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
export const ABILITY_LABELS: Record<AbilityKey, string> = {
  str: 'STR',
  dex: 'DEX',
  con: 'CON',
  int: 'INT',
  wis: 'WIS',
  cha: 'CHA',
};

export const ABILITY_NAMES: Record<AbilityKey, string> = {
  str: 'Strength',
  dex: 'Dexterity',
  con: 'Constitution',
  int: 'Intelligence',
  wis: 'Wisdom',
  cha: 'Charisma',
};
export const SPELLCASTING_ABILITIES: AbilityKey[] = ['int', 'wis', 'cha'];

export const SIZES = ['Tiny', 'Small', 'Medium', 'Large', 'Huge', 'Gargantuan'];
export const CREATURE_TYPES = [
  'Aberration',
  'Beast',
  'Celestial',
  'Construct',
  'Dragon',
  'Elemental',
  'Fey',
  'Fiend',
  'Giant',
  'Humanoid',
  'Monstrosity',
  'Ooze',
  'Plant',
  'Undead',
];
export const CHALLENGE_RATINGS = [
  '0',
  '1/8',
  '1/4',
  '1/2',
  ...Array.from({ length: 30 }, (_, index) => String(index + 1)),
];
export const HIT_DIE_SIZES = [4, 6, 8, 10, 12, 20];
export const DAMAGE_TYPES = [
  'acid',
  'bludgeoning',
  'cold',
  'fire',
  'force',
  'lightning',
  'necrotic',
  'piercing',
  'poison',
  'psychic',
  'radiant',
  'slashing',
  'thunder',
];
export const CONDITIONS = [
  'blinded',
  'charmed',
  'deafened',
  'exhaustion',
  'frightened',
  'grappled',
  'incapacitated',
  'invisible',
  'paralyzed',
  'petrified',
  'poisoned',
  'prone',
  'restrained',
  'stunned',
  'unconscious',
];
export const LANGUAGES = [
  'Common',
  'Dwarvish',
  'Elvish',
  'Giant',
  'Gnomish',
  'Goblin',
  'Halfling',
  'Orc',
  'Abyssal',
  'Celestial',
  'Deep Speech',
  'Draconic',
  'Infernal',
  'Primordial',
  'Aquan',
  'Auran',
  'Ignan',
  'Terran',
  'Sylvan',
  'Undercommon',
  'Druidic',
  "Thieves' Cant",
  'telepathy 60 ft.',
  'telepathy 120 ft.',
];
export const ALIGNMENTS = [
  'lawful good',
  'neutral good',
  'chaotic good',
  'lawful neutral',
  'neutral',
  'chaotic neutral',
  'lawful evil',
  'neutral evil',
  'chaotic evil',
  'unaligned',
];
export const TYPE_TAGS = [
  'aarakocra',
  'demon',
  'devil',
  'dwarf',
  'elf',
  'gnoll',
  'gnome',
  'goblinoid',
  'human',
  'kobold',
  'lizardfolk',
  'merfolk',
  'orc',
  'shapechanger',
  'titan',
  'yuan-ti',
];
export const ARMOR_SOURCES = [
  'natural armor',
  'padded armor',
  'leather armor',
  'studded leather',
  'hide armor',
  'chain shirt',
  'scale mail',
  'breastplate',
  'half plate',
  'ring mail',
  'chain mail',
  'splint',
  'plate',
  'shield',
  'mage armor',
];
export const SENSE_TYPES = ['darkvision', 'blindsight', 'tremorsense', 'truesight'] as const;
export type SenseType = (typeof SENSE_TYPES)[number];
export const SENSE_RANGES = [10, 30, 60, 90, 120, 150, 300];
export const SKILL_CHOICES: SkillChoice[] = [
  'acrobatics',
  'animalHandling',
  'arcana',
  'athletics',
  'deception',
  'history',
  'insight',
  'intimidation',
  'investigation',
  'medicine',
  'nature',
  'perception',
  'performance',
  'persuasion',
  'religion',
  'sleightOfHand',
  'stealth',
  'survival',
];
export const SPEED_KEYS = ['fly', 'swim', 'climb', 'burrow'] as const;
export type SpeedKey = 'walk' | (typeof SPEED_KEYS)[number];

export type FeatureSection = 'trait' | 'action' | 'bonus' | 'reaction' | 'legendary';
export const FEATURE_SECTIONS: { value: FeatureSection; label: string }[] = [
  { value: 'trait', label: 'Trait' },
  { value: 'action', label: 'Action' },
  { value: 'bonus', label: 'Bonus action' },
  { value: 'reaction', label: 'Reaction' },
  { value: 'legendary', label: 'Legendary action' },
];
const FEATURE_SECTION_KEYS: FeatureSection[] = [
  'trait',
  'action',
  'bonus',
  'reaction',
  'legendary',
];

export type MonsterFeatureForm = {
  id: string;
  section: FeatureSection;
  name: string;
  description: string;
  isAttack: boolean;
  attackType: 'melee' | 'ranged';
  spellAttack: boolean;
  ability: AbilityKey;
  proficient: boolean;
  toHitBonus: number;
  reach: number;
  range: string;
  target: string;
  damageDice: string;
  damageBonus: number;
  addAbilityToDamage: boolean;
  damageType: string;
};

export type MultiattackRow = { attackName: string; count: number };

/** Spell slots and spell names for one level. Level 0 is cantrips and ignores slots. */
export type SpellLevelForm = { slots: number; spells: string };
export type SpellcastingForm = {
  enabled: boolean;
  ability: AbilityKey;
  levels: SpellLevelForm[];
};

export type MonsterForm = {
  name: string;
  creatureType: string;
  typeTags: string;
  size: string;
  alignment: string;
  cr: string;
  ac: number;
  acSource: string;
  hitDiceCount: number;
  hitDieSize: number;
  includeConInHp: boolean;
  hitBonus: number;
  speeds: Record<SpeedKey, number>;
  hover: boolean;
  senses: string;
  languages: string;
  scores: Record<AbilityKey, number>;
  saveProficiencies: AbilityKey[];
  skillProficiencies: SkillChoice[];
  resistances: string;
  immunities: string;
  vulnerabilities: string;
  conditionImmunities: string;
  features: MonsterFeatureForm[];
  multiattack: MultiattackRow[];
  spellcasting: SpellcastingForm;
  legendaryActionCount: number;
  lore: string;
};

type MonsterEntryItem = EntryItem & { doesAttacks?: Array<{ name?: string; number?: number }> };

const ATTACK_PATTERN = /(melee|ranged)\s+(weapon|spell)\s+attack:\s*([+-]\d+)\s+to\s+hit/i;
const DAMAGE_PATTERN = /\d+\s*\(\s*([^)]+?)\s*\)\s*([a-z]+)\s+damage/i;

export const abilityModifier = (score: number): number => Math.floor((score - 10) / 2);

export const formatSigned = (value: number): string => (value >= 0 ? `+${value}` : `${value}`);

export const parseChallengeRating = (cr: string): number => {
  const [numerator, denominator] = cr.split('/');
  return denominator ? Number(numerator) / Number(denominator) : Number(numerator);
};

export const proficiencyBonus = (cr: string): number => {
  const value = parseChallengeRating(cr);
  return value < 5 ? 2 : Math.floor((value - 1) / 4) + 2;
};

export function parseDice(expression: string): { count: number; size: number } | null {
  const match = expression.trim().match(/^(\d+)d(\d+)$/i);
  if (!match) return null;
  const count = Number(match[1]);
  const size = Number(match[2]);
  return count >= 1 && size >= 1 ? { count, size } : null;
}

const diceAverage = (count: number, size: number): number => Math.floor((count * (size + 1)) / 2);

const signedModifier = (value: number): string =>
  value === 0 ? '' : ` ${value > 0 ? '+' : '-'} ${Math.abs(value)}`;

export const splitList = (value: string): string[] =>
  value
    .split(',')
    .map(item => item.trim())
    .filter(Boolean);

const isSense = (entry: string, sense: SenseType) => entry.toLowerCase().startsWith(sense);

/** The entry for one sense in a comma-separated senses string, or '' when absent. */
export const findSense = (senses: string, sense: SenseType): string =>
  splitList(senses).find(entry => isSense(entry, sense)) ?? '';

/** Replaces one sense's entry, leaving the others alone. An empty value removes it. */
export const setSense = (senses: string, sense: SenseType, value: string): string =>
  [...splitList(senses).filter(entry => !isSense(entry, sense)), value].filter(Boolean).join(', ');

export const otherSenses = (senses: string): string =>
  splitList(senses)
    .filter(entry => !SENSE_TYPES.some(sense => isSense(entry, sense)))
    .join(', ');

export const setOtherSenses = (senses: string, others: string): string =>
  [
    ...splitList(senses).filter(entry => SENSE_TYPES.some(sense => isSense(entry, sense))),
    ...splitList(others),
  ].join(', ');

export function createFeature(overrides: Partial<MonsterFeatureForm> = {}): MonsterFeatureForm {
  return {
    id: uuidv4(),
    section: 'action',
    name: '',
    description: '',
    isAttack: false,
    attackType: 'melee',
    spellAttack: false,
    ability: 'str',
    proficient: true,
    toHitBonus: 0,
    reach: 5,
    range: '',
    target: 'one target',
    damageDice: '1d6',
    damageBonus: 0,
    addAbilityToDamage: true,
    damageType: 'slashing',
    ...overrides,
  };
}

export function createSpellcastingForm(): SpellcastingForm {
  return {
    enabled: false,
    ability: 'int',
    levels: Array.from({ length: 10 }, () => ({ slots: 0, spells: '' })),
  };
}

export function createDefaultMonsterForm(): MonsterForm {
  return {
    name: '',
    creatureType: 'Beast',
    typeTags: '',
    size: 'Medium',
    alignment: 'unaligned',
    cr: '1',
    ac: 13,
    acSource: '',
    hitDiceCount: 3,
    hitDieSize: 8,
    includeConInHp: true,
    hitBonus: 0,
    speeds: { walk: 30, fly: 0, swim: 0, climb: 0, burrow: 0 },
    hover: false,
    senses: '',
    languages: '',
    scores: { str: 14, dex: 12, con: 13, int: 6, wis: 11, cha: 7 },
    saveProficiencies: [],
    skillProficiencies: [],
    resistances: '',
    immunities: '',
    vulnerabilities: '',
    conditionImmunities: '',
    features: [createFeature({ name: 'Claw', isAttack: true })],
    multiattack: [],
    spellcasting: createSpellcastingForm(),
    legendaryActionCount: 0,
    lore: '',
  };
}

/** Hit points from hit dice. CON per die is added when includeConInHp is set. */
export function buildHitPoints(
  form: Pick<MonsterForm, 'hitDiceCount' | 'hitDieSize' | 'includeConInHp' | 'hitBonus' | 'scores'>
): { average: number; formula: string } {
  const conBonus = form.includeConInHp ? form.hitDiceCount * abilityModifier(form.scores.con) : 0;
  const bonus = form.hitBonus + conBonus;
  return {
    average: Math.max(1, diceAverage(form.hitDiceCount, form.hitDieSize) + bonus),
    formula: `${form.hitDiceCount}d${form.hitDieSize}${signedModifier(bonus)}`,
  };
}

function buildFeatureEntry(feature: MonsterFeatureForm, form: MonsterForm): EntryItem {
  const name = feature.name.trim();
  const description = feature.description.trim();
  if (!feature.isAttack) {
    return { type: 'item', name, entries: [description] };
  }

  const mod = abilityModifier(form.scores[feature.ability]);
  const profBonus = proficiencyBonus(form.cr);
  const toHit = mod + (feature.proficient ? profBonus : 0) + feature.toHitBonus;
  const damageFlat = (feature.addAbilityToDamage ? mod : 0) + feature.damageBonus;
  const dice = parseDice(feature.damageDice);
  const average = dice ? diceAverage(dice.count, dice.size) + damageFlat : 0;

  const kind = feature.attackType === 'melee' ? 'Melee' : 'Ranged';
  const attackType = feature.spellAttack ? 'Spell' : 'Weapon';
  const reach =
    feature.attackType === 'melee'
      ? `reach ${feature.reach} ft.`
      : `range ${feature.range.trim()} ft.`;
  const target = feature.target.trim() || 'one target';
  const line = `${kind} ${attackType} Attack: ${formatSigned(toHit)} to hit, ${reach}, ${target}.`;
  const hit = `Hit: ${average} (${feature.damageDice.trim()}${signedModifier(
    damageFlat
  )}) ${feature.damageType.trim().toLowerCase()} damage.`;

  return { type: 'item', name, entries: [[line, hit, description].filter(Boolean).join(' ')] };
}

function buildSpellcasting(form: MonsterForm, profBonus: number): MonsterSpellcasting | null {
  if (!form.spellcasting.enabled) return null;
  const spells: MonsterSpell = {};
  const breakdowns = spells as Record<number, MonsterSpellBreakdown>;
  form.spellcasting.levels.forEach((row, level) => {
    const list = splitList(row.spells);
    if (!list.length) return;
    breakdowns[level] = level === 0 ? { spells: list } : { slots: row.slots, spells: list };
  });

  const ability = form.spellcasting.ability;
  const mod = abilityModifier(form.scores[ability]);
  const name = form.name.trim() || 'creature';
  const saveDc = 8 + profBonus + mod;
  const attackBonus = formatSigned(profBonus + mod);
  return {
    name: 'Spellcasting',
    headerEntries: [
      `The ${name} is a spellcaster. Its spellcasting ability is ${ABILITY_NAMES[ability]} (spell save DC ${saveDc}, ${attackBonus} to hit with spell attacks).`,
    ],
    ability,
    spells,
  };
}

/** Pure form → Monster conversion. Produces the text format MonsterParser reads. */
export function buildMonster(form: MonsterForm): Monster {
  const mods = Object.fromEntries(
    ABILITY_KEYS.map(key => [key, abilityModifier(form.scores[key])])
  ) as Record<AbilityKey, number>;
  const profBonus = proficiencyBonus(form.cr);

  const save: Monster['save'] = {};
  for (const key of form.saveProficiencies) {
    save[key] = formatSigned(profBonus + mods[key]);
  }

  const skill = Object.fromEntries(
    SKILL_CHOICES.map(choice => {
      const proficient = form.skillProficiencies.includes(choice);
      const bonus = proficient ? profBonus + mods[SKILL_ABILITY[choice]] : 0;
      return [choice, proficient ? formatSigned(bonus) : ''];
    })
  ) as Monster['skill'];

  const perceptionBonus =
    mods.wis + (form.skillProficiencies.includes('perception') ? profBonus : 0);

  const speed: CreatureSpeed = { walk: form.speeds.walk };
  for (const key of SPEED_KEYS) {
    if (form.speeds[key] > 0) speed[key] = form.speeds[key];
  }
  if (form.hover && form.speeds.fly > 0) speed.hover = true;

  const typeTags = splitList(form.typeTags);
  const type: MonsterType = typeTags.length
    ? { type: form.creatureType, tags: typeTags }
    : form.creatureType;
  const ac: MonsterAc = form.acSource.trim()
    ? { ac: form.ac, from: splitList(form.acSource) }
    : form.ac;

  const sectionEntries = (section: FeatureSection): Entry[] =>
    form.features
      .filter(feature => feature.section === section && feature.name.trim())
      .map(feature => buildFeatureEntry(feature, form));

  const action: Entries = [];
  const multiattackRows = form.multiattack.filter(row => row.attackName.trim());
  if (multiattackRows.length) {
    const total = multiattackRows.reduce((sum, row) => sum + row.count, 0);
    const parts = multiattackRows.map(row => `${row.count} with ${row.attackName.trim()}`);
    const multiattack: MonsterEntryItem = {
      type: 'item',
      name: 'Multiattack',
      entries: [
        `The ${form.name.trim() || 'creature'} makes ${total} attack${
          total === 1 ? '' : 's'
        }: ${parts.join(' and ')}.`,
      ],
      doesAttacks: multiattackRows.map(row => ({
        name: row.attackName.trim(),
        number: row.count,
      })),
    };
    action.push(multiattack);
  }
  action.push(...sectionEntries('action'));

  const legendary: Entries = [];
  if (form.legendaryActionCount > 0) {
    const count = form.legendaryActionCount;
    const name = form.name.trim() || 'creature';
    legendary.push({
      type: 'item',
      name: 'Legendary Actions',
      entries: [
        `The ${name} can take ${count} legendary action${
          count === 1 ? '' : 's'
        }, choosing from the options below. Only one legendary action can be used at a time and only at the end of another creature's turn. The ${name} regains spent legendary actions at the start of its turn.`,
      ],
    });
  }
  legendary.push(...sectionEntries('legendary'));

  const optionalList = (value: string) => {
    const list = splitList(value);
    return list.length ? list : undefined;
  };
  const senses = optionalList(form.senses);
  const spellcasting = buildSpellcasting(form, profBonus);
  const lore = form.lore
    .split(/\n\s*\n/)
    .map(paragraph => paragraph.trim())
    .filter(Boolean);

  return {
    name: form.name.trim() || 'Untitled creature',
    source: 'Custom',
    size: form.size,
    type,
    alignment: splitList(form.alignment),
    ac: [ac],
    hp: buildHitPoints(form),
    speed,
    str: form.scores.str,
    dex: form.scores.dex,
    con: form.scores.con,
    int: form.scores.int,
    wis: form.scores.wis,
    cha: form.scores.cha,
    save,
    skill,
    ...(senses ? { senses } : {}),
    passive: 10 + perceptionBonus,
    languages: splitList(form.languages),
    cr: form.cr,
    ...(optionalList(form.resistances) ? { resist: splitList(form.resistances) } : {}),
    ...(optionalList(form.immunities) ? { immune: splitList(form.immunities) } : {}),
    ...(optionalList(form.vulnerabilities) ? { vulnerable: splitList(form.vulnerabilities) } : {}),
    ...(optionalList(form.conditionImmunities)
      ? { conditionImmune: splitList(form.conditionImmunities) }
      : {}),
    ...(sectionEntries('trait').length ? { trait: sectionEntries('trait') } : {}),
    ...(action.length ? { action } : {}),
    ...(sectionEntries('bonus').length ? { bonus: sectionEntries('bonus') } : {}),
    ...(sectionEntries('reaction').length ? { reaction: sectionEntries('reaction') } : {}),
    ...(spellcasting ? { spellcasting: [spellcasting] } : {}),
    ...(legendary.length ? { legendary } : {}),
    ...(lore.length ? { lore } : {}),
  };
}

/** Returns the first problem with the form, or null when it can be saved. */
export function validateMonsterForm(form: MonsterForm): string | null {
  if (!form.name.trim()) return 'Monster name is required.';
  if (form.hitDiceCount < 1 || form.hitDiceCount > 50) {
    return 'Hit dice count must be between 1 and 50.';
  }
  if (!HIT_DIE_SIZES.includes(form.hitDieSize)) return 'Pick a valid hit die size.';
  if (!Number.isInteger(form.legendaryActionCount) || form.legendaryActionCount < 0) {
    return 'Legendary action count must be a whole number of 0 or more.';
  }

  const attackNames = new Set<string>();
  for (const feature of form.features) {
    const name = feature.name.trim();
    if (!name) return 'Every ability needs a name.';
    if (feature.isAttack) {
      if (!parseDice(feature.damageDice)) return `${name}: damage dice must look like 2d6.`;
      if (!feature.damageType.trim()) return `${name}: damage type is required.`;
      if (feature.attackType === 'melee' && !(feature.reach > 0)) {
        return `${name}: reach must be greater than 0.`;
      }
      if (feature.attackType === 'ranged' && !/^\d+(\/\d+)?$/.test(feature.range.trim())) {
        return `${name}: range must look like 80 or 80/320.`;
      }
      attackNames.add(name);
    } else if (!feature.description.trim()) {
      return `${name} needs a description.`;
    }
  }

  if (form.spellcasting.enabled) {
    const levels = form.spellcasting.levels;
    if (!levels.some(row => splitList(row.spells).length)) {
      return 'Spellcasting needs at least one spell.';
    }
    const badSlots = levels.some(
      (row, level) =>
        level > 0 && splitList(row.spells).length > 0 && !(row.slots >= 1 && row.slots <= 9)
    );
    if (badSlots) return 'Spell slots must be between 1 and 9.';
  }

  for (const row of form.multiattack) {
    if (!attackNames.has(row.attackName.trim())) {
      return 'Multiattack rows must reference an attack ability.';
    }
    if (!Number.isInteger(row.count) || row.count < 1) {
      return 'Multiattack counts must be whole numbers of 1 or more.';
    }
  }
  return null;
}

function entryText(entries: unknown): string {
  if (typeof entries === 'string') return entries;
  if (Array.isArray(entries)) return entries.map(entryText).filter(Boolean).join(' ');
  if (entries && typeof entries === 'object' && 'entries' in entries) {
    return entryText((entries as { entries: unknown }).entries);
  }
  return '';
}

/** Reads one ability's text back into an editable feature. Unrecognized text stays as a description. */
function featureFromText(
  section: FeatureSection,
  name: string,
  text: string,
  scores: Record<AbilityKey, number>,
  profBonus: number
): MonsterFeatureForm {
  const plain = createFeature({ section, name, description: text.trim() });
  const attack = text.match(ATTACK_PATTERN);
  const damage = text.match(DAMAGE_PATTERN);
  if (!attack || !damage) return plain;

  const diceMatch = (damage[1] ?? '').replace(/\s+/g, '').match(/^(\d+d\d+)([+-]\d+)?$/i);
  if (!diceMatch) return plain;

  const attackType = (attack[1] ?? '').toLowerCase() === 'melee' ? 'melee' : 'ranged';
  const spellAttack = (attack[2] ?? '').toLowerCase() === 'spell';
  const toHit = Number(attack[3]);
  const candidates: AbilityKey[] = spellAttack
    ? ['int', 'wis', 'cha']
    : attackType === 'melee'
    ? ['str', 'dex']
    : ['dex', 'str'];
  const ability: AbilityKey =
    candidates.find(key => toHit - profBonus - abilityModifier(scores[key]) === 0) ??
    candidates[0] ??
    'str';
  const mod = abilityModifier(scores[ability]);
  const flat = Number(diceMatch[2] ?? 0);
  const addAbilityToDamage = flat === mod;

  const reachMatch = text.match(/reach\s+(\d+)\s*ft/i);
  const rangeMatch = text.match(/range\s+(\d+(?:\/\d+)?)\s*ft/i);
  const targetMatch = text.match(
    /(?:reach\s+\d+\s*ft|range\s+\d+(?:\/\d+)?\s*ft)\.?,\s*([^.]+)\./i
  );
  const rest = text
    .slice((damage.index ?? 0) + damage[0].length)
    .replace(/^\s*\.?\s*/, '')
    .trim();

  return createFeature({
    section,
    name,
    description: rest,
    isAttack: true,
    attackType,
    spellAttack,
    ability,
    proficient: true,
    toHitBonus: toHit - profBonus - mod,
    reach: reachMatch ? Number(reachMatch[1]) : 5,
    range: rangeMatch?.[1] ?? '30/120',
    target: targetMatch?.[1]?.trim() || 'one target',
    damageDice: diceMatch[1] ?? '1d6',
    damageBonus: addAbilityToDamage ? 0 : flat,
    addAbilityToDamage,
    damageType: (damage[2] ?? 'slashing').toLowerCase(),
  });
}

function loadSpellcasting(monster: Monster): SpellcastingForm {
  const spellcasting = createSpellcastingForm();
  const casting = monster.spellcasting?.[0];
  if (!casting) return spellcasting;

  spellcasting.enabled = true;
  const ability = casting.ability as AbilityKey;
  if (SPELLCASTING_ABILITIES.includes(ability)) spellcasting.ability = ability;
  for (let level = 0; level <= 9; level++) {
    const breakdown = casting.spells?.[level as keyof MonsterSpell];
    if (!breakdown) continue;
    spellcasting.levels[level] = {
      slots: breakdown.slots ?? (level === 0 ? 0 : 1),
      spells: breakdown.spells.join(', '),
    };
  }
  return spellcasting;
}

/** Monster → editable form. Used to reopen saved monsters, including ones from the older creator. */
export function monsterToForm(monster: Monster): MonsterForm {
  const cr = typeof monster.cr === 'string' ? monster.cr : monster.cr.cr;
  const profBonus = proficiencyBonus(cr);
  const scores: Record<AbilityKey, number> = {
    str: monster.str,
    dex: monster.dex,
    con: monster.con,
    int: monster.int,
    wis: monster.wis,
    cha: monster.cha,
  };

  const firstAc = monster.ac[0];
  let ac = 10;
  let acSource = '';
  if (typeof firstAc === 'number') {
    ac = firstAc;
  } else if (typeof firstAc === 'string') {
    ac = parseInt(firstAc, 10) || 10;
  } else if (firstAc) {
    ac = firstAc.ac ?? 10;
    acSource = (firstAc.from ?? []).join(', ');
  }

  const hp = monster.hp;
  const average = typeof hp === 'number' ? hp : hp.average;
  const formulaMatch = typeof hp === 'object' ? hp.formula.match(/^(\d+)d(\d+)/i) : null;
  const hitDiceCount = formulaMatch ? Number(formulaMatch[1]) : 1;
  const hitDieSize = formulaMatch ? Number(formulaMatch[2]) : 8;
  const diceBase = diceAverage(hitDiceCount, hitDieSize);
  const usableDice = hitDiceCount >= 1 && hitDiceCount <= 50 && HIT_DIE_SIZES.includes(hitDieSize);

  const type = monster.type;
  const sizeValue = Array.isArray(monster.size) ? monster.size[0] ?? 'Medium' : monster.size;
  const damageList = (list?: unknown[]) =>
    (list ?? []).filter((item): item is string => typeof item === 'string').join(', ');

  const features: MonsterFeatureForm[] = [];
  const multiattack: MultiattackRow[] = [];
  let legendaryActionCount = 0;

  for (const section of FEATURE_SECTION_KEYS) {
    for (const entry of monster[section] ?? []) {
      if (typeof entry !== 'object' || !('name' in entry)) continue;
      const item = entry as MonsterEntryItem;
      if (typeof item.name !== 'string') continue;
      const name = item.name.trim();
      const text = entryText(item.entries);

      if (/^multiattack$/i.test(name) && Array.isArray(item.doesAttacks)) {
        for (const attack of item.doesAttacks) {
          if (attack.name && attack.number) {
            multiattack.push({ attackName: attack.name, count: attack.number });
          }
        }
        continue;
      }
      if (section === 'legendary' && /^legendary actions?$/i.test(name)) {
        legendaryActionCount = Number(text.match(/can take (\d+) legendary/i)?.[1] ?? 3);
        continue;
      }
      features.push(featureFromText(section, name, text, scores, profBonus));
    }
  }

  return {
    lore: (monster.lore ?? []).map(entryText).join('\n\n'),
    name: monster.name,
    creatureType: typeof type === 'string' ? type : type.type,
    typeTags: typeof type === 'object' ? (type.tags ?? []).join(', ') : '',
    size: sizeValue,
    alignment: monster.alignment.join(', '),
    cr,
    ac,
    acSource,
    hitDiceCount: usableDice ? hitDiceCount : 1,
    hitDieSize: usableDice ? hitDieSize : 8,
    includeConInHp: false,
    hitBonus: usableDice ? average - diceBase : average - diceAverage(1, 8),
    speeds: {
      walk: monster.speed.walk ?? 0,
      fly: monster.speed.fly ?? 0,
      swim: monster.speed.swim ?? 0,
      climb: monster.speed.climb ?? 0,
      burrow: monster.speed.burrow ?? 0,
    },
    hover: !!monster.speed.hover,
    senses: (monster.senses ?? []).join(', '),
    languages: monster.languages.join(', '),
    scores,
    saveProficiencies: ABILITY_KEYS.filter(key => !!monster.save?.[key]),
    skillProficiencies: SKILL_CHOICES.filter(choice => !!monster.skill?.[choice]),
    resistances: damageList(monster.resist),
    immunities: damageList(monster.immune),
    vulnerabilities: damageList(monster.vulnerable),
    conditionImmunities: damageList(monster.conditionImmune),
    features,
    multiattack,
    spellcasting: loadSpellcasting(monster),
    legendaryActionCount,
  };
}
