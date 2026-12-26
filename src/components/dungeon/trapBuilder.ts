import { pick, rollInt, type Rng } from './random';
import type { DungeonTrap, SavingThrow, TrapSeverity } from '../../types';

export const TRAP_SEVERITIES: TrapSeverity[] = ['setback', 'dangerous', 'deadly'];

type TrapTemplate = {
  name: string;
  trigger: string;
  effect: string;
  detection: string;
  countermeasure: string;
  saveAbility: SavingThrow;
  damageType: string;
};

const TEMPLATES: TrapTemplate[] = [
  {
    name: 'Collapsing floor',
    trigger: 'A creature puts weight on the middle of a false floor.',
    effect: 'The floor swings open and drops everyone on it into a spiked pit.',
    detection: 'A seam in the flagstones and a hollow sound underfoot.',
    countermeasure: 'Wedge the panel with spikes, or find the narrow solid ledge.',
    saveAbility: 'dex',
    damageType: 'piercing',
  },
  {
    name: 'Volley of darts',
    trigger: 'A pressure plate sinks with a soft click.',
    effect: 'Darts fire from small holes in the walls across the whole area.',
    detection: 'Rows of tiny holes at chest height and one raised tile.',
    countermeasure: 'Plug the holes with wax or cloth, or jam the plate.',
    saveAbility: 'dex',
    damageType: 'piercing',
  },
  {
    name: 'Swinging blade',
    trigger: 'A tripwire is snapped at ankle height.',
    effect: 'A heavy blade swings down from a slot in the ceiling.',
    detection: 'A taut wire and a long dark slot overhead.',
    countermeasure: 'Cut the wire on the safe side of its anchor.',
    saveAbility: 'dex',
    damageType: 'slashing',
  },
  {
    name: 'Falling ceiling',
    trigger: 'A false support pillar is touched or moved.',
    effect: 'Loose stone and timber crash down, leaving rubble behind.',
    detection: 'Fresh dust, cracked supports, and a pillar that does not match.',
    countermeasure: 'Shore up the ceiling or leave the pillar alone.',
    saveAbility: 'dex',
    damageType: 'bludgeoning',
  },
  {
    name: 'Flame jets',
    trigger: 'Light falls on a crystal eye set in the far wall.',
    effect: 'Nozzles in the walls fill the area with fire for several seconds.',
    detection: 'Scorch marks and the smell of old lamp oil.',
    countermeasure: 'Cover the crystal or cross in darkness.',
    saveAbility: 'dex',
    damageType: 'fire',
  },
  {
    name: 'Poisoned needle',
    trigger: 'A handle or lock is opened without the proper key.',
    effect: 'A needle springs out and injects a numbing venom.',
    detection: 'A tiny hole beside the keyway and a dried green stain.',
    countermeasure: 'Bend the needle back with thin tools before opening.',
    saveAbility: 'con',
    damageType: 'poison',
  },
  {
    name: 'Choking gas',
    trigger: 'A lid, door, or sarcophagus is lifted.',
    effect: 'Sickly vapour pours out and hangs in the air.',
    detection: 'Sealed joints, dead vermin, and a sweet odour.',
    countermeasure: 'Hold your breath and seal the vent, or ventilate the room first.',
    saveAbility: 'con',
    damageType: 'poison',
  },
  {
    name: 'Warding glyph',
    trigger: 'A creature reads or steps across an arcane mark without the passphrase.',
    effect: 'The glyph detonates in a burst of crackling energy.',
    detection: 'Faint chalk lines that glimmer when looked at sideways.',
    countermeasure: 'Dispel the glyph or carefully break one line of the circle.',
    saveAbility: 'dex',
    damageType: 'lightning',
  },
  {
    name: 'Rolling boulder',
    trigger: 'A chain underfoot is pulled loose.',
    effect: 'A stone sphere breaks free and crushes everything along the path.',
    detection: 'A sloped floor polished by something heavy.',
    countermeasure: 'Spike the chain or brace the release hatch.',
    saveAbility: 'str',
    damageType: 'bludgeoning',
  },
  {
    name: 'Whispering idol',
    trigger: 'A creature meets the gaze of a carved face.',
    effect: 'A voice hammers at the minds of everyone who can hear it.',
    detection: 'Offerings scattered in a circle and claw marks on the walls.',
    countermeasure: 'Blindfold the idol or stop your ears before approaching.',
    saveAbility: 'wis',
    damageType: 'psychic',
  },
  {
    name: 'Freezing flood',
    trigger: 'A drain cover is disturbed.',
    effect: 'Icy water surges in and both exits drop shut.',
    detection: 'Water lines high on the walls and grates near the ceiling.',
    countermeasure: 'Jam the portcullis open before touching the drain.',
    saveAbility: 'str',
    damageType: 'cold',
  },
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

export function generateTrap(
  level: number,
  severity: TrapSeverity = 'dangerous',
  rng: Rng = Math.random
): DungeonTrap {
  const template = pick(TEMPLATES, rng);
  const [min, max] = DC_RANGE[severity];
  return {
    ...template,
    severity,
    detectDc: rollInt(min, max, rng),
    disableDc: rollInt(min, max, rng),
    saveDc: rollInt(min, max, rng),
    damage: DAMAGE_DICE[levelTier(level)]![severity],
  };
}
