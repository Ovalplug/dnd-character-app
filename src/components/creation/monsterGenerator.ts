import {
  ABILITY_KEYS,
  CHALLENGE_RATINGS,
  CREATURE_TYPES,
  SIZES,
  SKILL_CHOICES,
  SPELLCASTING_ABILITIES,
  abilityModifier,
  createFeature,
  parseChallengeRating,
} from './monsterBuilder';
import type {
  AbilityKey,
  FeatureSection,
  MonsterFeatureForm,
  MonsterForm,
  MultiattackRow,
  SpellLevelForm,
} from './monsterBuilder';

export type Rng = () => number;

export type GeneratorOptions = {
  /** Fields to keep as given. Empty or unset fields are rolled. */
  keep?: Partial<Pick<MonsterForm, 'name' | 'creatureType' | 'size' | 'alignment' | 'cr'>>;
  /** true or false forces spellcasting. null or unset rolls a chance. */
  spellcasting?: boolean | null;
  /** true or false forces legendary actions. null or unset rolls a chance. */
  legendary?: boolean | null;
};

type AttackProfile = { name: string; attackType: 'melee' | 'ranged'; damageType: string };
type PooledFeature = { name: string; description: string };

const ALIGNMENTS = [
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
const NAME_START = [
  'Ash',
  'Grave',
  'Thorn',
  'Mire',
  'Gloom',
  'Bone',
  'Storm',
  'Iron',
  'Vile',
  'Frost',
  'Ember',
  'Night',
  'Rot',
  'Dread',
  'Hollow',
  'Rust',
  'Blight',
  'Tide',
  'Cinder',
  'Fen',
  'Shade',
  'Gall',
  'Skull',
  'Venom',
];
const NAME_END = [
  'fang',
  'maw',
  'warden',
  'stalker',
  'crawler',
  'hulk',
  'wraith',
  'howler',
  'reaver',
  'lurker',
  'brood',
  'claw',
  'shrike',
  'gorger',
  'walker',
  'hound',
  'weaver',
  'colossus',
  'creeper',
  'herald',
];
const LANGUAGE_OPTIONS = [
  '',
  'Common',
  'Common, Goblin',
  'Abyssal',
  'Sylvan',
  'Draconic',
  'Infernal',
  'Deep Speech',
  'Giant',
  'Undercommon',
  'Primordial',
  'Common, Elvish',
  'Common, Orc',
];
const CONDITIONS = ['charmed', 'frightened', 'poisoned', 'exhaustion', 'paralyzed', 'prone'];

const MELEE_ATTACKS: AttackProfile[] = [
  { name: 'Claw', attackType: 'melee', damageType: 'slashing' },
  { name: 'Bite', attackType: 'melee', damageType: 'piercing' },
  { name: 'Slam', attackType: 'melee', damageType: 'bludgeoning' },
  { name: 'Tail', attackType: 'melee', damageType: 'bludgeoning' },
  { name: 'Stinger', attackType: 'melee', damageType: 'poison' },
  { name: 'Gore', attackType: 'melee', damageType: 'piercing' },
  { name: 'Tentacle', attackType: 'melee', damageType: 'bludgeoning' },
  { name: 'Hooked Blade', attackType: 'melee', damageType: 'slashing' },
  { name: 'Pincer', attackType: 'melee', damageType: 'bludgeoning' },
  { name: 'Burning Touch', attackType: 'melee', damageType: 'fire' },
  { name: 'Withering Grasp', attackType: 'melee', damageType: 'necrotic' },
  { name: 'Glaive', attackType: 'melee', damageType: 'slashing' },
  { name: 'Maul', attackType: 'melee', damageType: 'bludgeoning' },
];
const RANGED_ATTACKS: AttackProfile[] = [
  { name: 'Acid Spit', attackType: 'ranged', damageType: 'acid' },
  { name: 'Frost Bolt', attackType: 'ranged', damageType: 'cold' },
  { name: 'Thrown Spear', attackType: 'ranged', damageType: 'piercing' },
  { name: 'Ember Orb', attackType: 'ranged', damageType: 'fire' },
  { name: 'Barbed Quill', attackType: 'ranged', damageType: 'piercing' },
  { name: 'Spark Lash', attackType: 'ranged', damageType: 'lightning' },
  { name: 'Mind Spike', attackType: 'ranged', damageType: 'psychic' },
  { name: 'Hurled Rock', attackType: 'ranged', damageType: 'bludgeoning' },
  { name: 'Sickly Ray', attackType: 'ranged', damageType: 'necrotic' },
];

const TRAITS: PooledFeature[] = [
  {
    name: 'Amphibious',
    description: 'The creature can breathe air and water.',
  },
  {
    name: 'Spider Climb',
    description:
      'The creature can climb difficult surfaces, including ceilings, without an ability check.',
  },
  {
    name: 'Ambusher',
    description:
      'The creature has advantage on attack rolls against any creature that has not yet taken a turn.',
  },
  {
    name: 'Sunlight Sensitivity',
    description:
      'While in sunlight, the creature has disadvantage on attack rolls and on Wisdom (Perception) checks that rely on sight.',
  },
  {
    name: 'False Appearance',
    description:
      'While motionless, the creature cannot be told apart from an ordinary object or feature of its surroundings.',
  },
  {
    name: 'Siege Monster',
    description: 'The creature deals double damage to objects and structures.',
  },
  {
    name: 'Blood Frenzy',
    description:
      'The creature has advantage on melee attack rolls against any creature that does not have all its hit points.',
  },
  {
    name: 'Flyby',
    description:
      'The creature does not provoke opportunity attacks when it flies out of an enemy’s reach.',
  },
  {
    name: 'Stench',
    description:
      'A creature that starts its turn within 5 feet must succeed on a Constitution saving throw or be poisoned until the start of its next turn.',
  },
  {
    name: 'Death Burst',
    description:
      'When the creature dies, it bursts, and each creature within 5 feet must succeed on a Dexterity saving throw or take 2d6 damage.',
  },
  {
    name: 'Incorporeal Movement',
    description:
      'The creature can move through other creatures and objects as if they were difficult terrain.',
  },
  {
    name: 'Reckless',
    description:
      'At the start of its turn, the creature can gain advantage on melee attack rolls, but attack rolls against it have advantage until its next turn.',
  },
  {
    name: 'Sure-Footed',
    description:
      'The creature has advantage on Strength and Dexterity saving throws against effects that would knock it prone.',
  },
  {
    name: 'Mimicry',
    description:
      'The creature can imitate voices and sounds. A successful Wisdom (Insight) check reveals the imitation.',
  },
  {
    name: 'Devil’s Sight',
    description: 'Magical darkness does not impede the creature’s darkvision.',
  },
  {
    name: 'Keen Senses',
    description:
      'The creature has advantage on Wisdom (Perception) checks that rely on sight, hearing, or smell.',
  },
  {
    name: 'Pack Tactics',
    description:
      "The creature has advantage on an attack roll against a creature if at least one of the creature's allies is within 5 feet of the target and the ally isn't incapacitated.",
  },
  {
    name: 'Magic Resistance',
    description:
      'The creature has advantage on saving throws against spells and other magical effects.',
  },
  {
    name: 'Regeneration',
    description:
      'The creature regains 5 hit points at the start of its turn if it has at least 1 hit point.',
  },
  {
    name: 'Relentless',
    description:
      'If the creature takes 10 damage or less that would reduce it to 0 hit points, it is reduced to 1 hit point instead.',
  },
];
const REACTIONS: PooledFeature[] = [
  {
    name: 'Parry',
    description:
      'The creature adds 2 to its AC against one melee attack that would hit it. It must see the attacker and be wielding a melee weapon.',
  },
  {
    name: 'Snapping Retort',
    description:
      'When a creature within 5 feet hits it, the creature makes one melee attack against that attacker.',
  },
  {
    name: 'Shield Ally',
    description:
      'When an ally within 5 feet is targeted by an attack, the creature imposes disadvantage on the roll.',
  },
  {
    name: 'Flicker Step',
    description:
      'When hit by an attack, the creature teleports up to 15 feet to a space it can see.',
  },
  {
    name: 'Deflect Missile',
    description: 'The creature reduces the damage of one ranged weapon attack that hits it by 10.',
  },
];
const BONUS_ACTIONS: PooledFeature[] = [
  {
    name: 'Sneak Away',
    description: 'The creature takes the Dash or Disengage action.',
  },
  {
    name: 'Leap',
    description: 'The creature jumps up to 20 feet without provoking opportunity attacks.',
  },
  {
    name: 'Rally',
    description:
      'One ally within 30 feet that can hear the creature can use its reaction to move up to half its speed.',
  },
  {
    name: 'Vanish',
    description: 'The creature takes the Hide action while in dim light or darkness.',
  },
  {
    name: 'Shove',
    description:
      'A creature within 5 feet must succeed on a Strength saving throw or be pushed 10 feet or knocked prone.',
  },
];
const LEGENDARY_OPTIONS: PooledFeature[] = [
  {
    name: 'Detect',
    description: 'The creature makes a Wisdom (Perception) check.',
  },
  {
    name: 'Move',
    description: 'The creature moves up to its speed without provoking opportunity attacks.',
  },
  {
    name: 'Terrify',
    description:
      'One creature within 30 feet must succeed on a Wisdom saving throw or be frightened until the end of its next turn.',
  },
  {
    name: 'Summon Shadows',
    description: 'A 10-foot radius within 60 feet becomes heavily obscured until the next turn.',
  },
  {
    name: 'Quake',
    description:
      'Creatures within 10 feet must succeed on a Strength saving throw or be knocked prone.',
  },
];

const SPELLS_BY_LEVEL: string[][] = [
  ['fire bolt', 'mage hand', 'minor illusion', 'light', 'prestidigitation'],
  ['magic missile', 'shield', 'detect magic', 'mage armor', 'sleep'],
  ['misty step', 'scorching ray', 'invisibility', 'hold person', 'web'],
  ['fireball', 'counterspell', 'fly', 'lightning bolt', 'hypnotic pattern'],
  ['greater invisibility', 'ice storm', 'polymorph', 'dimension door'],
  ['cone of cold', 'hold monster', 'wall of force', 'telekinesis'],
  ['chain lightning', 'disintegrate', 'globe of invulnerability'],
  ['finger of death', 'plane shift', 'teleport'],
  ['antimagic field', 'feeblemind', 'dominate monster'],
  ['meteor swarm', 'time stop', 'wish'],
];

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const capitalize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

const randInt = (min: number, max: number, rng: Rng): number =>
  min + Math.floor(rng() * (max - min + 1));

const pick = <T>(items: readonly T[], rng: Rng): T => items[Math.floor(rng() * items.length)] as T;

const sample = <T>(items: readonly T[], count: number, rng: Rng): T[] => {
  const pool = [...items];
  const out: T[] = [];
  while (out.length < count && pool.length > 0) {
    const [item] = pool.splice(Math.floor(rng() * pool.length), 1);
    if (item !== undefined) out.push(item);
  }
  return out;
};

const pooled = (section: FeatureSection, entry: PooledFeature): MonsterFeatureForm =>
  createFeature({ section, name: entry.name, description: entry.description });

const baseArmorClass = (crValue: number): number => {
  if (crValue <= 1) return 13;
  if (crValue <= 4) return 14;
  if (crValue <= 8) return 15;
  if (crValue <= 12) return 16;
  if (crValue <= 16) return 17;
  if (crValue <= 20) return 18;
  return 19;
};

/**
 * Builds a complete, valid monster form. CR drives ability scores, AC, HP, attack
 * bonus and damage so the result roughly tracks the 5e creature-building guidelines.
 * Pass an rng to make results repeatable.
 */
export function generateMonsterForm(
  options: GeneratorOptions = {},
  rng: Rng = Math.random
): MonsterForm {
  const keep = options.keep ?? {};
  const cr = keep.cr || pick(CHALLENGE_RATINGS, rng);
  const crValue = parseChallengeRating(cr);
  const usesSpells = options.spellcasting ?? rng() < 0.25;
  const hasLegendary = options.legendary ?? (crValue >= 5 && rng() < 0.5);

  const tierMod = Math.min(9, 2 + Math.floor(crValue / 4));
  const primaryProfile = rng() < 0.25 ? pick(RANGED_ATTACKS, rng) : pick(MELEE_ATTACKS, rng);
  const secondProfile = pick(
    MELEE_ATTACKS.filter(profile => profile.name !== primaryProfile.name),
    rng
  );
  const attackAbility: AbilityKey =
    primaryProfile.attackType === 'ranged' ? 'dex' : pick<AbilityKey>(['str', 'dex'], rng);
  const spellAbility = pick(SPELLCASTING_ABILITIES, rng);

  const scores: Record<AbilityKey, number> = {
    str: randInt(8, 14, rng),
    dex: randInt(8, 14, rng),
    con: randInt(10, 16, rng),
    int: randInt(4, 14, rng),
    wis: randInt(8, 14, rng),
    cha: randInt(4, 14, rng),
  };
  scores[attackAbility] = 10 + 2 * tierMod;
  if (usesSpells) scores[spellAbility] = 10 + 2 * tierMod;

  const attackCount = crValue >= 12 ? 3 : crValue >= 3 ? 2 : 1;
  const perAttackDamage = Math.max(2, Math.round((3 + 2.5 * crValue) / attackCount));
  const dieSize = crValue >= 8 ? 10 : 8;
  const diceCount = clamp(Math.round((perAttackDamage - tierMod) / ((dieSize + 1) / 2)), 1, 20);

  const attackFeature = (
    profile: AttackProfile,
    name = profile.name,
    dice = `${diceCount}d${dieSize}`,
    section: FeatureSection = 'action'
  ): MonsterFeatureForm =>
    createFeature({
      section,
      name,
      isAttack: true,
      attackType: profile.attackType,
      ability: attackAbility,
      proficient: true,
      reach: 5,
      range: profile.attackType === 'ranged' ? '30/120' : '',
      target: 'one target',
      damageDice: dice,
      damageType: profile.damageType,
      addAbilityToDamage: true,
    });

  const attacks: MonsterFeatureForm[] = [attackFeature(primaryProfile)];
  if (attackCount > 1) attacks.push(attackFeature(secondProfile));
  const multiattack: MultiattackRow[] =
    attackCount > 1
      ? attacks.map((feature, index) => ({
          attackName: feature.name,
          count: index === 0 ? attackCount - (attacks.length - 1) : 1,
        }))
      : [];

  const features: MonsterFeatureForm[] = [
    ...sample(TRAITS, randInt(0, 2, rng), rng).map(entry => pooled('trait', entry)),
    ...attacks,
  ];
  if (rng() < 0.3) features.push(pooled('reaction', pick(REACTIONS, rng)));
  if (rng() < 0.2) features.push(pooled('bonus', pick(BONUS_ACTIONS, rng)));

  const legendaryActionCount = hasLegendary ? (crValue >= 10 ? 3 : 2) : 0;
  if (hasLegendary) {
    const legendaryDice = `${Math.max(1, diceCount - 1)}d${dieSize}`;
    features.push(attackFeature(primaryProfile, 'Tail Swipe', legendaryDice, 'legendary'));
    features.push(...sample(LEGENDARY_OPTIONS, 1, rng).map(entry => pooled('legendary', entry)));
  }

  const maxSpellLevel = Math.min(9, Math.max(1, Math.ceil(crValue / 2)));
  const levels: SpellLevelForm[] = Array.from({ length: 10 }, (_, level) => {
    if (!usesSpells || level > maxSpellLevel) return { slots: 0, spells: '' };
    const count = level === 0 ? 3 : randInt(2, 3, rng);
    const slots = level === 0 ? 0 : Math.max(1, 5 - Math.ceil(level / 2));
    return { slots, spells: sample(SPELLS_BY_LEVEL[level] ?? [], count, rng).join(', ') };
  });

  const conMod = abilityModifier(scores.con);
  const hpTarget = crValue < 1 ? 4 + crValue * 44 : 15 + 15 * crValue;
  const hpPerDie = Math.floor((dieSize + 1) / 2) + conMod;
  const flyBase = rng() < 0.2 ? pick([30, 40, 60], rng) : 0;

  return {
    name: keep.name?.trim() || `${pick(NAME_START, rng)} ${capitalize(pick(NAME_END, rng))}`,
    creatureType: keep.creatureType || pick(CREATURE_TYPES, rng),
    typeTags: '',
    size: keep.size || pick(SIZES, rng),
    alignment: keep.alignment || pick(ALIGNMENTS, rng),
    cr,
    ac: baseArmorClass(crValue),
    acSource: rng() < 0.4 ? pick(['natural armor', 'leather armor', 'chain shirt'], rng) : '',
    hitDiceCount: clamp(Math.round(hpTarget / Math.max(1, hpPerDie)), 1, 50),
    hitDieSize: dieSize,
    includeConInHp: true,
    hitBonus: 0,
    speeds: {
      walk: pick([25, 30, 30, 40], rng),
      fly: flyBase,
      swim: rng() < 0.2 ? 30 : 0,
      climb: 0,
      burrow: rng() < 0.1 ? 20 : 0,
    },
    hover: flyBase > 0 && rng() < 0.5,
    senses: rng() < 0.5 ? 'darkvision 60 ft.' : '',
    languages: pick(LANGUAGE_OPTIONS, rng),
    scores,
    saveProficiencies: sample(ABILITY_KEYS, crValue >= 4 ? 2 : 0, rng),
    skillProficiencies: sample(SKILL_CHOICES, randInt(0, 2, rng), rng),
    resistances: rng() < 0.3 ? 'bludgeoning, piercing, slashing' : '',
    immunities: rng() < 0.15 ? 'poison' : '',
    vulnerabilities: rng() < 0.1 ? 'fire' : '',
    conditionImmunities: rng() < 0.2 ? pick(CONDITIONS, rng) : '',
    features,
    multiattack,
    spellcasting: { enabled: usesSpells, ability: spellAbility, levels },
    legendaryActionCount,
    lore: '',
  };
}
