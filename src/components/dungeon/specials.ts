import { pick, type Rng } from './random';

/** Things that make a room more than a place to fight. Shown to the DM only. */
export const SPECIALS: Record<string, string[]> = {
  Puzzle: [
    'Four statues face different ways. Turning them all to face the empty chair opens a niche.',
    'A floor of lettered tiles. Stepping out the word carved above the door is safe.',
    'Three levers and a riddle about age: pull them from youngest to oldest.',
    'A scale must be balanced using only what is found in the room to release the door.',
    'Braziers must be lit in the order of the colours in a faded mural.',
    'A voice asks what the party will leave behind. Any sincere answer opens the way.',
    'A sliding stone map of the dungeon. Solving it reveals a hidden room to the DM’s choosing.',
    'Water channels must be turned so that the flow reaches a dry basin.',
    'Mirrors on swivels must guide a single beam of light onto a crystal.',
    'Bells of different sizes must be rung to copy a tune heard elsewhere in the dungeon.',
    'A door with no handle opens only while everyone in the room has their eyes shut.',
    'Game pieces on a board are mid-match. Making the winning move unlocks a drawer.',
    'Seven keys, one lock, and a rhyme that rules out all but one.',
    'A clock must be set to the hour shown on a portrait to stop a slow leak of sand.',
  ],
  Encounter: [
    'A wounded scout from a rival party will trade directions for healing.',
    'A prisoner swears to be innocent. Only half of the story is true.',
    'A lost child of one of the local monsters wants to be taken home.',
    'A peddler has set up shop here and refuses to say how they got in.',
    'A ghost repeats its last day and can be questioned if addressed by name.',
    'A talking skull offers three answers, one of them a lie.',
    'A deserter wants to change sides and knows where the leader sleeps.',
    'A sleeping guardian can be slipped past, or woken and bargained with.',
    'Two inhabitants are in the middle of a bitter argument and want a judge.',
    'An old adventurer has barricaded themselves in and trusts nobody.',
    'A tame beast wears a collar with a message tucked inside.',
    'A trapped spirit will reveal a secret door if its remains are moved.',
  ],
  Discovery: [
    'A journal describes a shortcut and warns about one room by name.',
    'A partial map shows a chamber that should be behind the north wall.',
    'A key on a cord fits a lock somewhere deeper in.',
    'A carving explains how the master of this place can be weakened.',
    'A body carries a letter that would interest someone powerful.',
    'A password is scratched under a table.',
    'A cache of supplies: rations, rope, torches and two days of clean water.',
    'A mural shows the dungeon’s history, including a detail everyone else got wrong.',
    'A ledger records who has been paying the inhabitants.',
    'A peephole looks into a neighbouring area.',
  ],
  Boon: [
    'A quiet alcove where a short rest is perfectly safe.',
    'A fountain that restores a few hit points to each creature once.',
    'A shrine that grants advantage on one saving throw after an offering.',
    'A whetstone that gives a weapon a keen edge for the next fight.',
    'A warm hearth where exhaustion can be shaken off.',
    'A blessing stone that lets one creature reroll a single die today.',
    'An old ward keeps the creatures of this place from crossing the threshold.',
  ],
  Hazard: [
    'Ankle-deep slime makes the floor difficult terrain.',
    'A field of broken glass or bone makes silent movement very hard.',
    'Heavy fog limits sight to a few paces.',
    'A wild magic eddy twists any spell cast here.',
    'Extreme heat saps those in heavy armour who linger.',
    'A strong current of air snuffs open flames.',
    'The floor is coated in ice and running is risky.',
    'A chasm splits the room, crossed by a single narrow beam.',
    'A silence hangs over the middle of the room and no words carry.',
    'Rot has weakened the floor near the walls.',
  ],
  Oddity: [
    'Coins dropped here roll uphill.',
    'Everything said in this room is repeated an hour later.',
    'A door on the far wall is only painted on, yet something knocks on it.',
    'One candle cannot be put out by any means.',
    'Time passes slowly: an hour inside is a few minutes outside.',
    'Plants grow toward whoever is speaking.',
    'The party’s shadows point toward the nearest treasure.',
    'A single perfect apple sits on a plinth and never spoils.',
    'Rain falls from the ceiling and leaves nothing wet.',
    'A stone face snores, and hushes if anyone notices.',
  ],
};

export const SPECIAL_KINDS = Object.keys(SPECIALS);

export function generateSpecial(rng: Rng = Math.random, avoid: string[] = []): string {
  const all = Object.entries(SPECIALS).flatMap(([kind, entries]) =>
    entries.map(entry => `${kind}: ${entry}`)
  );
  const unused = all.filter(entry => !avoid.includes(entry));
  return pick(unused.length ? unused : all, rng);
}
