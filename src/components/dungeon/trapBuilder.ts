import { pick, rollInt, type Rng } from './random';
import type { DungeonTrap, SavingThrow, TrapKind, TrapSeverity } from '../../types';

export const TRAP_SEVERITIES: TrapSeverity[] = ['setback', 'dangerous', 'deadly'];
export const TRAP_KINDS: TrapKind[] = ['mechanical', 'magical', 'natural'];

type TrapTemplate = {
  name: string;
  trigger: string;
  effect: string;
  detection: string;
  countermeasure: string;
  saveAbility: SavingThrow;
  damageType: string;
};

// name|trigger|effect|how to spot it|how to disable it|save|damage type
const trap = (text: string): TrapTemplate => {
  const [name, trigger, effect, detection, countermeasure, saveAbility, damageType] = text
    .split('|')
    .map(part => part.trim()) as [string, string, string, string, string, SavingThrow, string];
  return { name, trigger, effect, detection, countermeasure, saveAbility, damageType };
};

export const TRAP_TEMPLATES: Record<TrapKind, TrapTemplate[]> = {
  mechanical: [
    `Collapsing floor|A creature puts weight on the middle of a false floor.|
      The floor swings open and drops everyone on it into a spiked pit.|
      A seam in the flagstones and a hollow sound underfoot.|
      Wedge the panel with spikes, or find the narrow solid ledge.|dex|piercing`,
    `Volley of darts|A pressure plate sinks with a soft click.|
      Darts fire from small holes in the walls across the whole area.|
      Rows of tiny holes at chest height and one raised tile.|
      Plug the holes with wax or cloth, or jam the plate.|dex|piercing`,
    `Swinging blade|A tripwire is snapped at ankle height.|
      A heavy blade swings down from a slot in the ceiling.|
      A taut wire and a long dark slot overhead.|
      Cut the wire on the safe side of its anchor.|dex|slashing`,
    `Falling ceiling|A false support pillar is touched or moved.|
      Loose stone and timber crash down, leaving rubble behind.|
      Fresh dust, cracked supports, and a pillar that does not match.|
      Shore up the ceiling or leave the pillar alone.|dex|bludgeoning`,
    `Rolling boulder|A chain underfoot is pulled loose.|
      A stone sphere breaks free and crushes everything along the path.|
      A sloped floor polished by something heavy.|
      Spike the chain or brace the release hatch.|str|bludgeoning`,
    `Crushing walls|The door slams once the middle of the room is crossed.|
      Two walls grind slowly together until the mechanism is stopped.|
      Scrape marks across the floor and no furniture touching the sides.|
      Jam the tracks with iron, or find the reset lever behind a loose stone.|str|bludgeoning`,
    `Spear gallery|Weight shifts onto any of the marked tiles.|
      Spears thrust out of the walls and then retract.|
      Round, oiled openings and tiles of a slightly different shade.|
      Walk only the unmarked tiles, or block the shafts with a shield.|dex|piercing`,
    `Falling net|A thread across the doorway is broken.|
      A weighted net drops, studded with hooks, and hauls victims upward.|
      Pulleys half hidden in the shadows above.|
      Cut the thread high and ease the counterweight down.|dex|piercing`,
    `Scything floor|A lid or drawer is opened.|
      Blades whirl out of slits in the floor at shin height.|
      Thin straight grooves swept oddly clean.|
      Wedge the grooves before opening, or open it from a distance.|dex|slashing`,
    `Crossbow nest|A door is opened more than a hand span.|
      Hidden crossbows loose a volley straight through the doorway.|
      A faint creak of tension and a cord along the hinge.|
      Reach through and unhook the cord, or open the door from the side.|dex|piercing`,
    `Tilting passage|A group stands together past the halfway point.|
      The floor pivots like a see-saw and slides everyone into a lower chamber.|
      A thin gap along the walls and a draught from below.|
      Cross one at a time, or drive pitons beneath the pivot.|dex|bludgeoning`,
    `Drowning cell|The portcullis drops behind the last creature to enter.|
      Water pours from the ceiling and the room begins to fill.|
      Stains high on the walls and a grate where a drain should be.|
      Prop the gate before entering, or clear the drain beneath the rubble.|str|bludgeoning`,
    `Chain flail ceiling|A lever is pulled the wrong way.|
      Spiked weights drop on chains and whirl across the room.|
      Chains coiled in ceiling recesses and gouges at head height.|
      Read the worn lever to learn its safe direction.|dex|bludgeoning`,
    `Bear jaws|A foot lands in a patch of loose straw or debris.|
      Iron jaws snap shut and hold fast on a short chain.|
      A glint of metal and debris laid too evenly.|
      Probe ahead with a pole, or lever the jaws apart.|dex|piercing`,
    `Weighted idol|The treasure is lifted from its pedestal.|
      The plinth rises and sets off stone blocks falling around it.|
      The pedestal rocks slightly and has a gap round its base.|
      Swap in an equal weight as the prize comes off.|dex|bludgeoning`,
    `Grinding stair|The fifth step from the top takes weight.|
      The steps fold flat into a ramp that ends in toothed rollers.|
      Hinges under each tread and a smell of old grease.|
      Step over the trigger, or chock the rollers from below.|dex|slashing`,
  ].map(trap),
  magical: [
    `Warding glyph|A creature reads or steps across an arcane mark without the passphrase.|
      The glyph detonates in a burst of crackling energy.|
      Faint chalk lines that glimmer when looked at sideways.|
      Dispel the glyph or carefully break one line of the circle.|dex|lightning`,
    `Flame jets|Light falls on a crystal eye set in the far wall.|
      Nozzles in the walls fill the area with fire for several seconds.|
      Scorch marks and the smell of old lamp oil.|
      Cover the crystal or cross in darkness.|dex|fire`,
    `Whispering idol|A creature meets the gaze of a carved face.|
      A voice hammers at the minds of everyone who can hear it.|
      Offerings scattered in a circle and claw marks on the walls.|
      Blindfold the idol or stop your ears before approaching.|wis|psychic`,
    `Frost rune|Warm breath reaches a blue symbol on the door.|
      A sphere of killing cold bursts outward.|
      A rim of frost that never melts.|
      Hold breath and scrape through the outer ring of the rune.|con|cold`,
    `Mirror of malice|A creature sees its own reflection for more than a moment.|
      The reflection strikes through the glass with stolen strength.|
      A mirror far cleaner than anything around it.|
      Throw a cloth over it without looking directly.|wis|psychic`,
    `Reversed gravity|The centre tile is crossed while carrying metal.|
      Everything falls to the ceiling, waits, and falls back.|
      Dust and pebbles resting on the ceiling.|
      Cross without metal, or tether to the doorway.|dex|bludgeoning`,
    `Necrotic ward|A coffin, book or chest is opened by the living.|
      A wave of grey light withers flesh.|
      Dead insects ringed around the object.|
      Speak the name written inside the lid, or dispel the ward.|con|necrotic`,
    `Thunder chime|A sound louder than a whisper is made in the room.|
      Hanging crystals answer with a deafening blast.|
      Clusters of thin crystal that tremble at your footsteps.|
      Move in silence, or wrap the crystals in cloth.|con|thunder`,
    `Sunburst lens|The shutters are disturbed.|
      A great lens floods the room with searing radiance.|
      A polished dome overhead and bleached patches on the floor.|
      Smash or cover the lens from outside the beam.|con|radiant`,
    `Animated furnishings|Anything is taken from the table.|
      Cutlery, chairs and candlesticks hurl themselves at the thief.|
      No dust on objects that have clearly not been used.|
      Put the object back and leave a coin in its place.|dex|piercing`,
    `Arcing pylons|A creature walks between two copper posts.|
      Lightning leaps from post to post through anything between.|
      Scorched lines on the floor joining the posts.|
      Ground a pylon with a chain, or crawl beneath the arc.|dex|lightning`,
    `Devouring words|An inscription is read aloud.|
      The words crawl off the wall and burn into the reader and listeners.|
      A verse carved much deeper than the rest, with its last line missing.|
      Read it backwards, or deface the first word.|int|psychic`,
    `Teleport snare|A creature steps into an unmarked square of light.|
      The victim is flung across the room into a wall or a waiting hazard.|
      A faint smell of ozone and objects scattered far from their shelves.|
      Toss grit to reveal the edges, then step around.|cha|force`,
    `Acid seal|A wax seal is broken without the matching ring.|
      A caustic spray erupts from the frame.|
      Pitted stone below the seal.|
      Lift the seal whole with a heated blade.|dex|acid`,
    `Soul lantern|A creature passes while the lantern burns.|
      The flame reaches out and drinks at the life of those nearby.|
      A lantern with no oil and a face in the flame.|
      Snuff it with holy water or a tightly fitted hood.|cha|necrotic`,
  ].map(trap),
  natural: [
    `Choking gas|A lid, door, or sarcophagus is lifted.|
      Sickly vapour pours out and hangs in the air.|
      Sealed joints, dead vermin, and a sweet odour.|
      Hold your breath and seal the vent, or ventilate the room first.|con|poison`,
    `Poisoned needle|A handle or lock is opened without the proper key.|
      A needle springs out and injects a numbing venom.|
      A tiny hole beside the keyway and a dried green stain.|
      Bend the needle back with thin tools before opening.|con|poison`,
    `Freezing flood|A drain cover is disturbed.|
      Icy water surges in and both exits drop shut.|
      Water lines high on the walls and grates near the ceiling.|
      Jam the portcullis open before touching the drain.|str|cold`,
    `Spore bloom|A swollen fungus is stepped on or struck.|
      A thick cloud of spores fills the air.|
      Pale puffballs and a velvet dust on everything.|
      Burn them from range, or cross with wet cloth over the face.|con|poison`,
    `Sinkhole crust|Too much weight gathers on a thin floor.|
      The ground gives way into a cavity full of sharp rock.|
      Cracks radiating outward and a hollow echo.|
      Spread out and rope together.|dex|bludgeoning`,
    `Firedamp pocket|An open flame is carried into the low ground.|
      Gas ignites in a rolling blast.|
      A sour smell and flames burning tall and blue.|
      Use covered lanterns and fan the gas out.|dex|fire`,
    `Stalactite fall|A loud noise shakes the chamber.|
      Stone spears drop from the roof.|
      Broken points littering the floor.|
      Keep quiet and stay close to the walls.|dex|piercing`,
    `Scalding vent|The crust over a hot spring cracks.|
      Steam and boiling mud erupt.|
      Warm ground, bubbling sounds and mineral crust.|
      Test each step with a pole.|dex|fire`,
    `Webbed drop|A silk strand across the path is touched.|
      A mass of webbing falls, pinning victims and ringing the alarm.|
      Sheets of silk overhead with husks hanging in them.|
      Burn the anchor strands before passing.|str|piercing`,
    `Grasping vines|Blood or sweat touches the roots.|
      Thorned creepers seize and drag creatures toward a hollow trunk.|
      Old bones tangled in the greenery.|
      Salt the roots or keep well clear of them.|str|piercing`,
    `Quickmire|A creature strays from the firm stones.|
      Sucking mud pulls the victim down and crushes the breath out.|
      A flat, unnaturally smooth patch with no tracks.|
      Lay planks or follow the stepping stones.|str|bludgeoning`,
    `Acid drip cavern|Vibration loosens the pooled droplets overhead.|
      A rain of caustic water falls.|
      Pitted floor and a sharp smell.|
      Move slowly beneath shields.|dex|acid`,
  ].map(trap),
};

const COMPLICATIONS = [
  'A bell rings, warning anything nearby.',
  'The exits seal for a minute afterwards.',
  'All lights in the area go out.',
  'The floor is left slick and counts as difficult terrain.',
  'The trap resets itself after one minute.',
  'Thick smoke or dust obscures the area.',
  'Victims are marked with a dye that glows in the dark.',
  'A second mechanism opens a cage nearby.',
  'The noise brings down a small rockfall behind the party.',
  'A voice announces the intruders in an old tongue.',
  'One random carried item is snatched away into a chute.',
  'The trigger can be reused deliberately against pursuers.',
];

// Damage dice for setback, dangerous and deadly traps, by level tier.
const DAMAGE_DICE: Record<TrapSeverity, string>[] = [
  { setback: '1d10', dangerous: '2d10', deadly: '4d10' },
  { setback: '2d10', dangerous: '4d10', deadly: '10d10' },
  { setback: '4d10', dangerous: '10d10', deadly: '18d10' },
  { setback: '10d10', dangerous: '18d10', deadly: '24d10' },
];

const DC_RANGE: Record<TrapSeverity, [number, number]> = {
  setback: [10, 11],
  dangerous: [12, 15],
  deadly: [16, 20],
};

export const levelTier = (level: number): number =>
  level >= 17 ? 3 : level >= 11 ? 2 : level >= 5 ? 1 : 0;

export type TrapChoice = {
  kind?: TrapKind;
  /** Trap names already in use, skipped while others remain. */
  avoid?: string[];
};

export function generateTrap(
  level: number,
  severity: TrapSeverity = 'dangerous',
  rng: Rng = Math.random,
  { kind, avoid = [] }: TrapChoice = {}
): DungeonTrap {
  const all = (kind ? [kind] : TRAP_KINDS).flatMap(group =>
    TRAP_TEMPLATES[group].map(template => ({ ...template, kind: group }))
  );
  const unused = all.filter(template => !avoid.includes(template.name));
  const template = pick(unused.length ? unused : all, rng);
  const [min, max] = DC_RANGE[severity];
  const complication = rng() < 0.35 ? ` ${pick(COMPLICATIONS, rng)}` : '';
  return {
    ...template,
    effect: `${template.effect}${complication}`,
    severity,
    detectDc: rollInt(min, max, rng),
    disableDc: rollInt(min, max, rng),
    saveDc: rollInt(min, max, rng),
    damage: DAMAGE_DICE[levelTier(level)]![severity],
  };
}
