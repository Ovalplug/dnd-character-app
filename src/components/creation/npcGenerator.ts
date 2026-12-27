import type { GeneratedNpc, Monster, MonsterAc, NpcStats, SavingThrow } from '../../types';
import {
  ABILITY_KEYS,
  abilityModifier,
  parseChallengeRating,
  proficiencyBonus,
} from './monsterBuilder';
import type { Rng } from './monsterGenerator';

export type NpcTextKey =
  | 'ancestry'
  | 'pronouns'
  | 'role'
  | 'alignment'
  | 'personality'
  | 'ideal'
  | 'bond'
  | 'flaw'
  | 'appearance'
  | 'secret';

export type NpcLockKey = 'name' | 'stats' | NpcTextKey;

export type NpcDraft = GeneratedNpc & { name: string };

export type GenerateOptions = {
  locked?: Partial<Record<NpcLockKey, boolean>>;
  cr?: string;
  rng?: Rng;
};

export function draftToNpcData(draft: NpcDraft): GeneratedNpc {
  const data: GeneratedNpc = {
    ancestry: draft.ancestry,
    pronouns: draft.pronouns,
    role: draft.role,
    alignment: draft.alignment,
    personality: draft.personality,
    ideal: draft.ideal,
    bond: draft.bond,
    flaw: draft.flaw,
    appearance: draft.appearance,
    secret: draft.secret,
  };
  if (draft.stats) data.stats = { ...draft.stats, scores: { ...draft.stats.scores } };
  if (draft.monsterLink) data.monsterLink = { ...draft.monsterLink };
  return data;
}

type RoleEntry = { name: string; ability: SavingThrow; armor: number };

const FIRST_NAMES = [
  'Mira',
  'Tomas',
  'Kestrel',
  'Nym',
  'Bran',
  'Sable',
  'Ilyra',
  'Rook',
  'Perrin',
  'Vesha',
  'Dain',
  'Lio',
  'Oswin',
  'Maren',
  'Corra',
  'Fenn',
  'Hesper',
  'Jorin',
  'Aldric',
  'Yara',
  'Pell',
  'Tamsin',
  'Gorran',
  'Wren',
  'Anselm',
  'Brisa',
  'Cael',
  'Dessa',
  'Emrik',
  'Fable',
  'Garrick',
  'Hollin',
  'Isolde',
  'Jasper',
  'Kaela',
  'Lorcan',
  'Merrit',
  'Nessa',
  'Orin',
  'Petra',
  'Quill',
  'Rhoswen',
  'Silas',
  'Thessaly',
  'Ulric',
  'Vanya',
  'Wystan',
  'Xanthe',
  'Yorick',
  'Zara',
  'Amon',
  'Bexley',
  'Ciro',
  'Delphine',
  'Eben',
  'Freya',
  'Ishan',
  'Kofi',
  'Leila',
  'Mateo',
  'Nia',
  'Ravi',
  'Soren',
  'Tove',
];

const SURNAMES = [
  'Thornfield',
  'Ashdown',
  'Brightwater',
  'Ironwood',
  'Moss',
  'Quickstep',
  'Duskwhisper',
  'Stone',
  'Redfern',
  'Blackbriar',
  'Marrow',
  'Copperhill',
  'Vale',
  'Greymantle',
  'Fairwind',
  'Hollis',
  'Kettering',
  'Dunmore',
  'Alderwick',
  'Barleycorn',
  'Coldwater',
  'Deepwell',
  'Emberly',
  'Foxglove',
  'Goodbarrel',
  'Hawthorne',
  'Inkwell',
  'Larkspur',
  'Mudfoot',
  'Nightingale',
  'Oakenshaw',
  'Pennywhistle',
  'Ravenscroft',
  'Saltmarsh',
  'Tallowmere',
  'Underhill',
  'Vantablack',
  'Whitlock',
  'Yewbranch',
  'of the Fens',
  'the Younger',
  'Twice-Born',
];

const ANCESTRIES = [
  'Human',
  'Elf',
  'Dwarf',
  'Halfling',
  'Gnome',
  'Half-elf',
  'Half-orc',
  'Dragonborn',
  'Tiefling',
  'Orc',
  'Aasimar',
  'Goliath',
  'Firbolg',
  'Tabaxi',
  'Kenku',
  'Lizardfolk',
  'Tortle',
  'Goblin',
  'Hobgoblin',
  'Kobold',
  'Genasi',
  'Changeling',
  'Satyr',
];

const PRONOUNS = ['she/her', 'he/him', 'they/them'];

const ALIGNMENTS = [
  'Lawful good',
  'Neutral good',
  'Chaotic good',
  'Lawful neutral',
  'True neutral',
  'Chaotic neutral',
  'Lawful evil',
  'Neutral evil',
  'Chaotic evil',
];

const ROLES: RoleEntry[] = [
  { name: 'Traveling merchant', ability: 'cha', armor: 0 },
  { name: 'Retired soldier', ability: 'str', armor: 2 },
  { name: 'Village healer', ability: 'wis', armor: 0 },
  { name: 'Curious scholar', ability: 'int', armor: 0 },
  { name: 'Guild artisan', ability: 'str', armor: 0 },
  { name: 'Street performer', ability: 'cha', armor: 0 },
  { name: 'Caravan guard', ability: 'con', armor: 2 },
  { name: 'Local guide', ability: 'dex', armor: 1 },
  { name: 'Temple acolyte', ability: 'wis', armor: 0 },
  { name: 'Information broker', ability: 'dex', armor: 0 },
  { name: 'Court noble', ability: 'cha', armor: 0 },
  { name: 'Smuggler', ability: 'dex', armor: 1 },
  { name: 'Blacksmith', ability: 'str', armor: 1 },
  { name: 'Farmer', ability: 'con', armor: 0 },
  { name: 'Sailor', ability: 'dex', armor: 0 },
  { name: 'Bounty hunter', ability: 'dex', armor: 2 },
  { name: 'Town watch captain', ability: 'str', armor: 3 },
  { name: 'Hedge wizard', ability: 'int', armor: 0 },
  { name: 'Wilderness ranger', ability: 'wis', armor: 1 },
  { name: 'Wandering bard', ability: 'cha', armor: 0 },
  { name: 'Mercenary', ability: 'str', armor: 3 },
  { name: 'Alchemist', ability: 'int', armor: 0 },
  { name: 'Innkeeper', ability: 'cha', armor: 0 },
  { name: 'Gravedigger', ability: 'con', armor: 0 },
  { name: 'Ratcatcher', ability: 'dex', armor: 0 },
  { name: 'Cartographer', ability: 'int', armor: 0 },
  { name: 'Tax collector', ability: 'int', armor: 1 },
  { name: 'Fortune teller', ability: 'wis', armor: 0 },
  { name: 'Fisher', ability: 'con', armor: 0 },
  { name: 'Miner', ability: 'str', armor: 0 },
  { name: 'Courier', ability: 'dex', armor: 0 },
  { name: 'Executioner', ability: 'str', armor: 1 },
  { name: 'Beekeeper', ability: 'wis', armor: 0 },
  { name: 'Lamplighter', ability: 'dex', armor: 0 },
  { name: 'Pit fighter', ability: 'con', armor: 1 },
  { name: 'Diplomat', ability: 'cha', armor: 0 },
  { name: 'Grave robber', ability: 'dex', armor: 1 },
  { name: 'Hermit', ability: 'wis', armor: 0 },
  { name: 'Knight errant', ability: 'str', armor: 4 },
  { name: 'Monster hunter', ability: 'dex', armor: 2 },
  { name: 'Librarian', ability: 'int', armor: 0 },
  { name: 'Brewer', ability: 'con', armor: 0 },
  { name: 'Cultist in hiding', ability: 'wis', armor: 0 },
  { name: 'Ship captain', ability: 'cha', armor: 1 },
];

const PERSONALITIES = [
  'Speaks softly, but never backs down from a promise.',
  'Treats every stranger like a potential friend.',
  'Measures every word and notices everything.',
  'Uses humor to hide how worried they are.',
  'Has a story for every occasion, most of them true.',
  'Gets excited about tiny details others overlook.',
  'Quick to laugh and slow to forgive an insult.',
  'Talks to animals and expects them to answer.',
  'Blunt to the point of rudeness, but always honest.',
  'Hums constantly when thinking, which drives others mad.',
  'Polite to a fault, even toward people they despise.',
  'Plans three steps ahead and expects everyone else to keep up.',
  'Cheerful in the face of disaster, which unnerves people.',
  'Keeps a running tally of favors owed in a small notebook.',
  'Distrusts magic and says so loudly.',
  'Offers food to everyone and takes refusal personally.',
  'Narrates their own actions under their breath.',
  'Never gives a straight answer to the first question.',
  'Collects odd facts and shares them at bad moments.',
  'Speaks in proverbs, some of which they invented.',
  'Is fiercely competitive about very small things.',
  'Apologises constantly, even to furniture.',
  'Remembers every face but no names.',
  'Treats every conversation as a negotiation.',
  'Sighs heavily before agreeing to anything.',
  'Is relentlessly optimistic and slightly exhausting.',
  'Whispers, as if someone is always listening.',
  'Flatters people shamelessly and means about half of it.',
  'Asks far too many personal questions.',
  'Goes very quiet when angry.',
];

const IDEALS = [
  'People deserve a second chance.',
  'Knowledge should never be hoarded.',
  'Order keeps the vulnerable safe.',
  'Freedom matters more than comfort.',
  'A fair deal is worth protecting.',
  'Family is chosen as much as inherited.',
  'Coin buys comfort, but respect buys safety.',
  'Every story deserves to be remembered.',
  'The strong owe protection to the weak.',
  'Nothing is worth more than a kept promise.',
  'Tradition is the thread that holds a town together.',
  'Progress is only progress if everyone benefits.',
  'Mercy is a weapon too.',
  'The gods help those who help themselves.',
  'Truth is worth any cost.',
  'A good meal can settle most quarrels.',
  'Nobody should die unremembered.',
  'Power must always answer to someone.',
  'Beauty is worth preserving, even at great expense.',
  'Everyone has a price, and that is no bad thing.',
  'The past should stay buried.',
  'Curiosity is a sacred duty.',
  'A home is something you build, not something you find.',
  'Debts must be paid, in coin or otherwise.',
  'No one is beyond redemption except the one asking.',
  'Peace is worth an ugly compromise.',
];

const BONDS = [
  'Saving money to bring a missing sibling home.',
  'Protecting the neighborhood that raised them.',
  'Searching for the person who taught them their trade.',
  'Keeping an old promise to a departed friend.',
  'Trying to restore a family heirloom.',
  'Owes a dangerous favor to someone powerful.',
  'Devoted to a temple that no longer exists.',
  'Would walk through fire for their apprentice.',
  'Has sworn to repay a debt to a dragon.',
  'Is raising an orphan who is not really their child.',
  'Wants to find the town where they were born.',
  'Loyal to a captain who was lost at sea.',
  'Shares a shrine with a patron they barely understand.',
  'Owns the inn that everyone in town depends on.',
  'Carries a letter they have never been able to deliver.',
  'Tends a garden planted by someone now gone.',
  'Sends half of every wage to a monastery without saying why.',
  'Is bound to a sibling who keeps landing in trouble.',
  'Would do anything for the mule that once saved their life.',
  'Guards the last copy of their grandmother’s songs.',
  'Feels responsible for a town they once failed to warn.',
  'Is engaged to someone they have never met.',
  'Keeps a lantern lit for a ship that is long overdue.',
  'Belongs to a secret society of amateur astronomers.',
  'Owes their education to a criminal who now wants a favour.',
];

const FLAWS = [
  'Cannot resist a risky wager.',
  'Holds a grudge longer than they should.',
  'Will take the blame to avoid asking for help.',
  'Trusts confident people too quickly.',
  'Cannot keep a secret when nervous.',
  'Puts duty ahead of their own safety.',
  'Lies easily when it seems convenient.',
  'Cannot walk away from an unsolved mystery.',
  'Drinks too much when the work is done.',
  'Assumes the worst about strangers.',
  'Refuses to admit a mistake, even obvious ones.',
  'Greedy for recognition and easily flattered.',
  'Ignores warnings about their own health.',
  'Has a temper that flares at the slightest disrespect.',
  'Leaves unfinished projects everywhere.',
  'Is terrified of the dark and hides it badly.',
  'Pockets small things without quite noticing.',
  'Cannot say no to anyone in tears.',
  'Believes every rumour and repeats it as fact.',
  'Spends money the moment it arrives.',
  'Picks fights with people much larger than themselves.',
  'Is deeply superstitious about left turns.',
  'Sleeps through anything, including alarms.',
  'Takes credit for other people’s work.',
  'Is jealous of anyone who seems happier.',
  'Would rather be liked than be right.',
];

const APPEARANCES = [
  'A weathered coat covered in carefully mended patches.',
  'Brightly polished boots and ink-stained fingers.',
  'A small collection of charms pinned to their collar.',
  'A silver streak in their hair and a steady gaze.',
  'A warm smile, a missing front tooth, and a quick stride.',
  'A neat uniform with one conspicuously mismatched button.',
  'Scarred knuckles and a surprisingly gentle voice.',
  'Dressed in layers of fine silk that have seen better days.',
  'Tattoos of river routes across both forearms.',
  'A wide-brimmed hat that never seems to come off.',
  'Freckled, sunburned, and always squinting into the distance.',
  'Long braids decorated with tiny bells that ring when they move.',
  'Clothes dyed in bright colors that clash on purpose.',
  'A heavy cloak with a hood that hides a pale, tired face.',
  'Carries a walking stick carved with the marks of many towns.',
  'One eye is green, the other a cloudy white.',
  'Smells strongly of cloves and has flour in their hair.',
  'Wears spectacles mended with copper wire.',
  'Is remarkably tall and apologetic about doorways.',
  'Has burn scars shaped like a handprint on one cheek.',
  'Keeps a live frog in a coat pocket.',
  'Dresses entirely in grey, down to the buttons.',
  'Jingles with far too many keys.',
  'Has immaculate hair and filthy boots.',
  'Missing two fingers and counts on the others anyway.',
  'Wears a medal they clearly did not earn.',
  'Has a laugh that can be heard across a market.',
];

const SECRETS = [
  'Quietly sends money to a rival who once saved their life.',
  'Has been hiding a letter that could change a local inheritance.',
  'Knows a shortcut into a place everyone thinks is sealed.',
  'Is using a false name to escape an old mistake.',
  'Has seen the party before, but cannot remember where.',
  'Keeps a map to a treasure they are afraid to find.',
  'Is secretly working for the local magistrate.',
  'Once broke a sacred oath and has never confessed it.',
  'Is slowly poisoning a business partner for the inheritance.',
  'Owns the deed to the land the party is currently standing on.',
  'Has a child they gave up years ago and still watches over.',
  'Knows exactly who started the fire that burned the old mill.',
  'Carries a cursed ring they cannot remove.',
  'Is a retired assassin who has sworn off killing for good.',
  'Is quietly building a rebellion under the town square.',
  'Cannot read, and has bluffed about it for twenty years.',
  'Is not entirely alive, and has not noticed.',
  'Swapped places with their noble twin long ago.',
  'Writes the scandalous pamphlets everyone is talking about.',
  'Feeds something in the cellar every third night.',
  'Sold the information that led to a friend’s arrest.',
  'Is a young dragon practising at being ordinary.',
  'Has already spent the money they are holding in trust.',
  'Saw the murder and was paid to forget it.',
  'Dreams accurate dreams and is terrified of sleeping.',
  'Is wanted under three names in the next kingdom.',
];

const choose = <T>(values: readonly T[], rng: Rng): T => values[Math.floor(rng() * values.length)]!;

const shuffle = <T>(values: readonly T[], rng: Rng): T[] => {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
};

const rollStatTotal = (rng: Rng): number => {
  const dice = Array.from({ length: 4 }, () => 1 + Math.floor(rng() * 6)).sort((a, b) => a - b);
  return dice[1]! + dice[2]! + dice[3]!;
};

const formatDamage = (crValue: number, mod: number): string => {
  const target = Math.max(2, Math.round(3 + 2 * crValue));
  const die = crValue >= 5 ? 10 : crValue >= 2 ? 8 : 6;
  const count = Math.max(1, Math.round((target - mod) / ((die + 1) / 2)));
  const base = `${count}d${die}`;
  if (mod === 0) return base;
  return `${base} ${mod > 0 ? '+' : '-'} ${Math.abs(mod)}`;
};

export function rollNpcStats(
  primary: SavingThrow,
  armor: number,
  cr: string,
  rng: Rng = Math.random
): NpcStats {
  const crValue = parseChallengeRating(cr);
  const rolls = Array.from({ length: 6 }, () => rollStatTotal(rng)).sort((a, b) => b - a);
  const order = [
    primary,
    ...shuffle(
      ABILITY_KEYS.filter(key => key !== primary),
      rng
    ),
  ];
  const crBoost = Math.min(3, Math.floor(crValue / 2));

  const scores = {} as Record<SavingThrow, number>;
  order.forEach((key, index) => {
    const boost = index === 0 ? crBoost : 0;
    scores[key] = Math.min(20, (rolls[index] ?? 10) + boost);
  });

  const attackMod = Math.max(abilityModifier(scores.str), abilityModifier(scores.dex));
  return {
    cr,
    ac: 10 + armor + Math.min(3, Math.floor(crValue / 2)),
    hp: Math.max(4, Math.round(4 + crValue * 12)),
    scores,
    attackBonus: proficiencyBonus(cr) + attackMod,
    damage: formatDamage(crValue, attackMod),
  };
}

export function rollStatsForRole(roleName: string, cr: string, rng: Rng = Math.random): NpcStats {
  // Roles not in the table (custom text) fall back to a random primary ability and no armor.
  const roleEntry = ROLES.find(role => role.name === roleName);
  const primary = roleEntry?.ability ?? choose(ABILITY_KEYS, rng);
  return rollNpcStats(primary, roleEntry?.armor ?? 0, cr, rng);
}

const monsterAcValue = (ac: MonsterAc | undefined): number => {
  if (typeof ac === 'number') return ac;
  if (typeof ac === 'string') return Number.parseInt(ac, 10) || 10;
  return ac?.ac ?? 10;
};

export function npcStatsFromMonster(monster: Monster): NpcStats {
  const cr = typeof monster.cr === 'string' ? monster.cr : monster.cr.cr;
  const crValue = parseChallengeRating(cr);
  const scores: Record<SavingThrow, number> = {
    str: monster.str,
    dex: monster.dex,
    con: monster.con,
    int: monster.int,
    wis: monster.wis,
    cha: monster.cha,
  };
  const attackMod = Math.max(abilityModifier(scores.str), abilityModifier(scores.dex));
  return {
    cr,
    ac: monsterAcValue(monster.ac[0]),
    hp: typeof monster.hp === 'number' ? monster.hp : monster.hp.average,
    scores,
    attackBonus: proficiencyBonus(cr) + attackMod,
    damage: formatDamage(crValue, attackMod),
  };
}

export function generateNpcDraft(current: NpcDraft, options: GenerateOptions = {}): NpcDraft {
  const rng = options.rng ?? Math.random;
  const locked = options.locked ?? {};
  const next: NpcDraft = { ...current };

  if (!locked.name) {
    next.name = `${choose(FIRST_NAMES, rng)} ${choose(SURNAMES, rng)}`;
  }
  next.ancestry = locked.ancestry ? current.ancestry : choose(ANCESTRIES, rng);
  next.pronouns = locked.pronouns ? current.pronouns : choose(PRONOUNS, rng);
  next.alignment = locked.alignment ? current.alignment : choose(ALIGNMENTS, rng);
  next.personality = locked.personality ? current.personality : choose(PERSONALITIES, rng);
  next.ideal = locked.ideal ? current.ideal : choose(IDEALS, rng);
  next.bond = locked.bond ? current.bond : choose(BONDS, rng);
  next.flaw = locked.flaw ? current.flaw : choose(FLAWS, rng);
  next.appearance = locked.appearance ? current.appearance : choose(APPEARANCES, rng);
  next.secret = locked.secret ? current.secret : choose(SECRETS, rng);

  if (!locked.role) {
    next.role = choose(ROLES, rng).name;
  }

  if (!locked.stats) {
    next.stats = rollStatsForRole(next.role, options.cr ?? '1', rng);
    // A rerolled stat block no longer matches the linked monster.
    delete next.monsterLink;
  }

  return next;
}
