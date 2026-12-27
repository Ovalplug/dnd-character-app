import type { DoorKind, RoomShape } from '../../types';

export type DungeonTheme = {
  id: string;
  label: string;
  /** Nouns used in generated dungeon names. */
  nouns: string[];
  creatureTypes: string[];
  environments: string[];
  shapes: RoomShape[];
  purposes: string[];
  features: string[];
  descriptions: string[];
  corridors: string[];
  doors: DoorKind[];
  sights: string[];
  sounds: string[];
  smells: string[];
  histories: string[];
  hooks: string[];
};

// Each list is written as one "a|b|c" string per theme to keep this file readable.
const list = (text: string): string[] =>
  text
    .split('|')
    .map(item => item.trim())
    .filter(Boolean);

/** Room types that could turn up in any dungeon. */
export const COMMON_PURPOSES = list(`
  Antechamber|Storeroom|Guard post|Collapsed hall|Well room|Forgotten shrine|Sleeping quarters|
  Kitchen|Workshop|Puzzle chamber|Trophy room|Meeting hall|Cell block|Privy|Junction|
  Hidden cache|Abandoned camp|Fountain court|Gallery|Refuse pit|Scrying room|Training yard|
  Records room|Pantry
`);

export const COMMON_FEATURES = list(`
  A collapsed section of ceiling|A campfire that is still warm|
  A message scratched into the wall|A skeleton still clutching a satchel|
  A shallow pool of clear water|A rope ladder leading up into darkness|
  A heavy table set for a meal|A broken statue lying in pieces|A locked iron cage|
  A narrow crack that breathes cool air|A pile of mouldering bedrolls|
  A tall mirror under a dust sheet|Fresh chalk marks left by another explorer|
  An iron lever with no obvious purpose|A row of empty weapon hooks|A sealed barrel that sloshes|
  Loose flagstones that rock underfoot|A faded tapestry hiding the wall|
  A round stone well with a frayed rope|A toppled bookshelf|A balcony overlooking the floor|
  A drain clogged with coins and hair|A bronze bell hanging from a chain|
  A child’s toy sitting alone|Scorch marks spreading from one corner|A stone bench worn smooth|
  A set of manacles bolted to the wall|A small offering bowl, recently filled
`);

export const COMMON_DESCRIPTIONS = list(`
  It takes a moment to notice how quiet it has become.|
  Someone has swept a clear path across the floor and nowhere else.|
  The walls here are newer than the rest, as though something was bricked in.|
  Water has found its way in and pooled along one side.|
  Signs of a recent struggle are everywhere.|Everything is coated in a fine grey dust.|
  The ceiling is much higher than the doorway suggests.|
  Three different hands have left marks on the walls, warning each other.|
  A draught comes from somewhere you cannot see.|The floor slopes gently toward the centre.|
  This place was abandoned in the middle of an ordinary day.|
  Your light seems to reach less far than it should.|
  Furniture has been dragged into a crude barricade.|
  The stonework changes style halfway across the room.|
  Small footprints circle the room many times.|
  The air is noticeably warmer here than in the passage outside.
`);

export const DUNGEON_THEMES: DungeonTheme[] = [
  {
    id: 'crypt',
    label: 'Crypt & tombs',
    nouns: list('Crypt|Barrow|Necropolis|Sepulchre|Catacombs'),
    creatureTypes: ['undead', 'construct'],
    environments: ['underdark', 'swamp'],
    shapes: ['rectangle', 'cross', 'alcoves', 'octagon', 'pillared', 't'],
    purposes: list(`
      Ossuary|Burial hall|Embalming chamber|Mourning chapel|Sealed tomb|Gravekeeper quarters|
      Reliquary|Hall of effigies|Charnel pit|Family vault|Candle store|Stonecutter’s workroom|
      Processional crypt|Lich’s study|Washing room for the dead|False tomb
    `),
    features: list(`
      Niches stacked with yellowed skulls|A cracked stone sarcophagus|Candle stubs that still smoke|
      A mural of a funeral procession|An iron brazier full of cold ash|
      Burial shrouds hanging like curtains|An epitaph with one name left blank|
      Canopic jars on a long shelf|A stone knight lying with sword on chest|
      Grave goods scattered by clumsy looters|An open coffin lined with fresh earth|
      A bone chandelier
    `),
    descriptions: list(`
      Dust lies thick here, broken only by a single trail of bare footprints.|
      Carved names cover the walls, and several have been deliberately scratched out.|
      The air is still and cold, and every sound seems to arrive late.|
      Stone lids lean against the walls as though something pushed them open.|
      A low altar faces a row of sealed alcoves.|
      Fresh flowers lie where no living person should have left them.|
      Every effigy has been turned to face the wall.|
      The bones here are arranged with unsettling care.|Frost rims the edges of the coffins.
    `),
    corridors: list(`
      A narrow passage lined with burial niches.|Worn steps lead down between carved mourners.|
      A vaulted walk where bone fragments crunch underfoot.|
      A sloping way sealed once, then broken open.|A passage whose walls are tiled with nameplates.|
      A low gallery where hanging cloth brushes your face.
    `),
    doors: ['stone', 'stone', 'iron', 'locked', 'secret', 'open', 'arcane'],
    sights: list(
      'pale blue grave-lights|guttering corpse candles|complete darkness|a thin green mist|' +
        'moonlight through a broken dome'
    ),
    sounds: list(
      'distant scraping of stone|a faint funeral chant|water dripping into bone|' +
        'a slow knocking from inside a wall|your own heartbeat and nothing else'
    ),
    smells: list('old incense|dry rot|damp earth|bitter embalming spice|stale lilies'),
    histories: list(`
      Built to honour a noble line, it was sealed after the last heir was buried alive.|
      A monastic order interred its saints here until something answered their prayers.|
      Plague dead were hurried below and the entrance bricked up without rites.|
      A necromancer bought the graveyard and has been renovating ever since.|
      Soldiers from both sides of an old war were buried together, and still disagree.
    `),
    hooks: list(`
      A mourner swears her long-buried father has been knocking from below.|
      A scholar pays well for the signet ring buried with the first lord.|
      Graves in the village are emptying, and the drag marks lead here.|
      A ghost will name its murderer once its bones are reunited.|
      The church bell rings at midnight and there is no one in the tower.
    `),
  },
  {
    id: 'cavern',
    label: 'Natural caverns',
    nouns: list('Caverns|Deeps|Grottoes|Hollows|Warrens'),
    creatureTypes: ['beast', 'monstrosity', 'ooze', 'plant'],
    environments: ['underdark', 'mountain', 'hill'],
    shapes: ['cave', 'cave', 'cave', 'cave', 'round', 'diamond'],
    purposes: list(`
      Grotto|Fungal garden|Underground pool|Nesting hollow|Crystal gallery|Collapsed cavern|
      Bat roost|Chasm ledge|Lava tube|Stalactite forest|Sinkhole floor|Hermit’s shelter|
      Bone midden|Waterfall chamber|Glowworm vault|Mud flats
    `),
    features: list(`
      Stalagmites tall enough to hide behind|A black pool of unknown depth|
      Clusters of glowing fungus|A pile of gnawed bones|Thick sheets of webbing|
      A crystal outcrop that hums when touched|A natural stone bridge|A steaming vent|
      Cave paintings in red ochre|A fissure too deep to sound|Pale, eyeless fish in a stream|
      Slick flowstone like a frozen waterfall
    `),
    descriptions: list(`
      The ceiling vanishes into darkness and something shifts far above.|
      Slick rock slopes down toward the sound of running water.|
      Scratches score the walls at head height and higher.|
      Warm, wet air rolls out in slow breaths.|Loose scree makes quiet movement difficult.|
      Mushroom caps as broad as tables crowd the floor.|Every whisper comes back as a chorus.|
      A crust of guano crackles underfoot.|Veins of quartz throw your light back in splinters.
    `),
    corridors: list(`
      A tight crawl that forces tall creatures to stoop.|
      A winding tunnel smoothed by ancient water.|
      A rocky squeeze with a shallow stream underfoot.|A ledge running above a long drop.|
      A burrow dug by something with very large claws.|A tunnel furred with pale moss.
    `),
    doors: ['open', 'open', 'open', 'open', 'stuck', 'secret', 'curtain'],
    sights: list(
      'dim fungal glow|glittering mineral veins|complete darkness|a distant shaft of daylight|' +
        'drifting luminous spores'
    ),
    sounds: list(
      'echoing drips|chittering somewhere close|a deep grinding rumble|the roar of hidden water|' +
        'the flutter of a thousand wings'
    ),
    smells: list('wet stone|sour guano|rich, rotting fungus|sulphur|cold clay'),
    histories: list(`
      Water carved these tunnels long before anything learned to hunt in them.|
      Miners broke into the caves and were not seen again.|
      An old tremor opened a way down to places that had never known light.|
      A druid circle kept this place until the last of them took root.|
      Smugglers used the upper caves and never dared the lower ones.
    `),
    hooks: list(`
      Livestock are vanishing near a newly opened sinkhole.|
      A herbalist needs a rare fungus that only grows far below.|
      A lost expedition left a map that stops halfway.|
      The town well has started to taste of copper.|
      A child came home with a gem and a story about a friendly voice.
    `),
  },
  {
    id: 'sewer',
    label: 'Sewers & undercity',
    nouns: list('Undercity|Drains|Sumps|Understreets|Warrens'),
    creatureTypes: ['humanoid', 'ooze', 'beast', 'monstrosity'],
    environments: ['urban', 'swamp'],
    shapes: ['rectangle', 'round', 'l', 't', 'cross', 'u'],
    purposes: list(`
      Cistern|Smugglers’ den|Sluice room|Rat warren|Forgotten cellar|Thieves’ meeting hall|
      Drainage junction|Black market stall|Pump house|Beggar king’s court|Fighting pit|
      Forger’s print room|Overflow tank|Buried shopfront|Body collector’s drop|Alchemist’s bolthole
    `),
    features: list(`
      A rusted sluice wheel|Stacked crates of contraband|A rickety plank bridge over foul water|
      Gang marks painted on brick|A makeshift bed and cooking fire|
      Iron grates letting in street noise|A whirlpool circling an open drain|
      A dice table made from a cellar door|Barrels of lamp oil|A wall of stolen shop signs|
      A punt tied to an iron ring|Mounds of congealed filth blocking a pipe
    `),
    descriptions: list(`
      Brown water slides past in a channel wider than it looks.|
      Someone has been living here, and left in a hurry.|
      Brick arches sag under the weight of the city above.|
      Lantern hooks line the walls, two of them still warm.|
      A tide mark shows this room floods to waist height.|
      The old street cobbles still show underfoot.|Rats line the ledges and do not move away.|
      Washing is strung between two dripping pipes.|Greasy smoke hangs beneath the vaulting.
    `),
    corridors: list(`
      A brick culvert with a narrow raised walkway.|
      A dripping service tunnel with rusted pipes overhead.|
      An ankle-deep channel that hides what lies beneath.|
      A passage through the cellars of long-gone houses.|
      A crawlway where the air is thick and warm.|A tiled drain big enough to walk upright.
    `),
    doors: ['wooden', 'iron', 'portcullis', 'barred', 'locked', 'stuck', 'secret', 'curtain'],
    sights: list(
      'shafts of light from drain grates|a smoky lantern|murky darkness|' +
        'sickly green slime-light|the orange flicker of a cook fire'
    ),
    sounds: list(
      'rushing water|scurrying claws|muffled voices overhead|a cart rumbling far above|' +
        'someone whistling a signal'
    ),
    smells: list('sewage|wet fur|cheap tallow smoke|vinegar and lye|rotting vegetables'),
    histories: list(`
      The old city was buried when the new one was built on top of it.|
      A thieves’ guild claimed these tunnels and then turned on itself.|
      An alchemist poured failed experiments into the drains for years.|
      The flood engineers never finished, and others moved into the gaps.|
      A plague quarantine walled a whole district underground.
    `),
    hooks: list(`
      A merchant’s shipment was stolen from below the warehouse floor.|
      People are waking with rat bites and no memory of the night.|
      The city watch will pay to clear a gang without any official record.|
      A noble’s heir has joined the beggar king and will not come home.|
      Green water is rising in the wealthiest district.
    `),
  },
  {
    id: 'temple',
    label: 'Profane temple',
    nouns: list('Temple|Sanctuary|Abbey|Shrine|Cathedral'),
    creatureTypes: ['fiend', 'humanoid', 'celestial', 'aberration'],
    environments: ['desert', 'mountain', 'underdark'],
    shapes: ['cross', 'octagon', 'pillared', 'round', 'alcoves', 'ring'],
    purposes: list(`
      Sanctum|Sacrificial hall|Scriptorium|Acolyte dormitory|Confession cells|Vestry|
      Summoning circle|Processional hall|Bell chamber|Penitents’ cloister|Oracle’s room|
      Relic treasury|Ritual bath|Choir loft|Offering store|High priest’s cell
    `),
    features: list(`
      A blood-stained altar|Tattered banners bearing a forgotten sigil|
      A scrying basin of black water|Rows of splintered pews|
      A statue whose face has been chiselled away|A ring of salt with one break in it|
      A pipe organ missing half its pipes|A wheel of prayer flags|
      Censers swinging with no hand to push them|A mosaic of a many-eyed sun|
      Robes hung neatly on numbered pegs|A ledger of confessions
    `),
    descriptions: list(`
      Mosaic eyes seem to follow anyone who crosses the floor.|
      The hum of an unfinished ritual still hangs in the air.|
      Every surface is inscribed with the same repeated prayer.|
      Offerings have been left recently, and they are not coins.|
      The room is spotlessly clean, which is somehow worse.|
      Coloured light falls from a window that looks onto solid rock.|
      Kneeling hollows are worn deep into the floor.|
      The holy symbols have all been hung upside down.|
      A half-finished hymn is chalked across the wall.
    `),
    corridors: list(`
      A colonnade of pillars carved as kneeling figures.|
      A passage where whispered prayers echo back changed.|
      A tiled walkway flanked by cold censers.|A stair of seven broad, uneven steps.|
      A hall where painted saints weep real damp.|
      A narrow penitents’ way strewn with sharp gravel.
    `),
    doors: ['wooden', 'stone', 'iron', 'locked', 'secret', 'open', 'curtain', 'arcane'],
    sights: list(
      'flickering red braziers|thin daylight from high slits|violet witch-light|' +
        'hundreds of votive candles|a golden glow with no source'
    ),
    sounds: list(
      'rhythmic chanting|a single tolling bell|unnatural silence|weeping behind a screen|' +
        'the rustle of many robes'
    ),
    smells: list('bitter incense|hot wax|copper|myrrh|burnt hair'),
    histories: list(`
      A respectable order slowly began to worship what it had sworn to imprison.|
      The temple was struck from every record, and its priests never left.|
      Pilgrims still arrive, guided by dreams they cannot explain.|
      It was built over an older shrine, which has started to take the place back.|
      A schism ended in a massacre, and both factions still hold their wings.
    `),
    hooks: list(`
      A missing acolyte left a note saying the god finally spoke.|
      A sacred relic must be recovered before the next new moon.|
      Townsfolk share the same nightmare of an altar beneath the hill.|
      A healing shrine now cures the sick and takes something in return.|
      The inquisitor sent ahead has stopped writing.
    `),
  },
  {
    id: 'fortress',
    label: 'Ruined fortress',
    nouns: list('Hold|Keep|Bastion|Citadel|Redoubt'),
    creatureTypes: ['humanoid', 'giant', 'monstrosity'],
    environments: ['hill', 'mountain', 'grassland'],
    shapes: ['rectangle', 'rectangle', 'l', 't', 'pillared', 'round', 'u'],
    purposes: list(`
      Guard room|Barracks|Armoury|Mess hall|War room|Prison block|Commander’s chamber|Forge|
      Stables|Gatehouse|Watchtower base|Infirmary|Quartermaster’s office|Great hall|Siege store|
      Kennels
    `),
    features: list(`
      Weapon racks, mostly empty|An overturned table used as cover|Arrow slits facing inward|
      A campfire with a pot still on it|A wall map stuck with daggers|
      Heavy chains bolted to the floor|A suit of armour someone uses as a coat stand|
      Kegs of ale, one tapped|A ballista missing its string|Regimental banners slashed to rags|
      A winch that controls a distant gate|Straw dummies bristling with arrows
    `),
    descriptions: list(`
      Old siege damage has been patched with rough timber.|
      Dice and coins lie abandoned mid-game.|
      The new occupants have painted their own colours over the old crest.|
      Bunks are crowded together and smell of long use.|
      A barricade of furniture faces the only door.|
      Daylight pours through a breach stopped with rubble.|
      A half-written report sits on the table.|Boots stand in a row beside the hearth.|
      The floor is scarred where heavy engines were dragged.
    `),
    corridors: list(`
      A stone gallery with murder holes overhead.|
      A straight hall where boot prints have worn a path.|
      A spiral descent barely wide enough for a shield.|A wall walk open to the wind.|
      A passage hung with the portraits of dead commanders.|A service way behind the great hall.
    `),
    doors: ['wooden', 'wooden', 'iron', 'portcullis', 'barred', 'locked', 'open'],
    sights: list(
      'sputtering torches|smoky lanterns|daylight through broken masonry|a roaring hearth|' +
        'cold moonlight through arrow slits'
    ),
    sounds: list(
      'rough laughter|a whetstone on steel|wind moaning through cracks|the tramp of a patrol|' +
        'an argument over rations'
    ),
    smells: list('woodsmoke|stale ale|oiled leather|wet dog|roasting meat'),
    histories: list(`
      The garrison mutinied during a long winter and no relief ever came.|
      It fell to treachery, and bandits have since made it their own.|
      Giant-kin took the lower halls and keep the upper ones for trophies.|
      A paranoid margrave built it to keep out a foe who was already inside.|
      It was won in a card game and abandoned by the winner.
    `),
    hooks: list(`
      Raiders operating from here are holding hostages for ransom.|
      The rightful heir wants the family banner flying again.|
      An army will march through the pass unless the fortress is cleared.|
      A deserter sells the party a way in, if they will free his brother.|
      Signal fires are burning on towers that should be empty.
    `),
  },
  {
    id: 'mine',
    label: 'Abandoned mine',
    nouns: list('Mine|Delve|Diggings|Shafts|Quarry'),
    creatureTypes: ['humanoid', 'construct', 'elemental', 'beast'],
    environments: ['mountain', 'hill', 'underdark'],
    shapes: ['cave', 'cave', 'rectangle', 'l', 't', 'ring'],
    purposes: list(`
      Ore chamber|Winch room|Foreman’s office|Smeltery|Flooded shaft|Tool store|Miners’ camp|
      Deep vein|Assay room|Powder magazine|Cart depot|Timber yard|Ventilation shaft|
      Gem cutter’s bench|Cave-in site|Pay office
    `),
    features: list(`
      An ore cart on warped rails|Rotting support beams|A broken winch over a deep shaft|
      Heaps of glittering tailings|Barrels marked as blasting powder|
      A canary cage with its door open|A half-buried drilling engine|
      A board of brass name tags, most still hung|A water wheel turning slowly|
      Picks left standing in the rock|A counting scale with odd weights|
      A speaking tube to the surface
    `),
    descriptions: list(`
      Pick marks end abruptly, as if the work stopped mid-swing.|
      Timbers groan whenever anyone speaks above a murmur.|
      A vein of ore gleams in the rock, untouched.|
      Tally marks on the wall count far more days than there should be.|
      Helmets and lanterns sit in a neat row with no owners.|
      Rails run straight into a wall of fallen rock.|A fine glittering dust hangs in your light.|
      Lunch pails sit open, their contents long since gone.|
      The rock here is warm and faintly ticking.
    `),
    corridors: list(`
      A timber-braced drift with rails running down the middle.|
      A low tunnel where dust pours from the ceiling.|A sloping shaft with a frayed guide rope.|
      A plank walkway over a worked-out pit.|A raw passage that was never shored up.|
      A hauling way grooved by years of sledges.
    `),
    doors: ['open', 'open', 'wooden', 'stuck', 'secret', 'iron', 'barred', 'curtain'],
    sights: list(
      'old oil lanterns|glinting ore|thick darkness|the blue flicker of marsh gas|' +
        'a grey square of sky far overhead'
    ),
    sounds: list(
      'creaking timbers|tapping from inside the rock|falling pebbles|a cart rolling on its own|' +
        'water sloshing below'
    ),
    smells: list('rock dust|lamp oil|sulphur|rusted iron|stagnant water'),
    histories: list(`
      The company dug too deep and sealed the lower levels with the night shift inside.|
      The richest vein ran straight into something that had been sleeping.|
      When the ore ran out, the machines were left running.|
      A strike turned violent and nobody came to reopen the gates.|
      Dwarven work lies beneath the human diggings, and it was sealed for a reason.
    `),
    hooks: list(`
      The owners want the mine reopened and will share the profits.|
      Tapping in the hills matches an old distress code.|
      A prospector came back rich, raving, and alone.|
      The ground beneath the village is starting to sag.|
      A widow wants her husband’s name tag brought home.
    `),
  },
  {
    id: 'arcane',
    label: 'Wizard’s sanctum',
    nouns: list('Sanctum|Spire|Athenaeum|Observatory|Vault'),
    creatureTypes: ['construct', 'elemental', 'aberration', 'fey'],
    environments: ['underdark', 'urban'],
    shapes: ['round', 'octagon', 'ring', 'diamond', 'cross', 'rectangle'],
    purposes: list(`
      Laboratory|Library|Observatory|Specimen vault|Golem workshop|Portal chamber|Study|
      Reagent store|Enchanting forge|Menagerie|Map room|Apprentices’ dormitory|Binding chamber|
      Gallery of failed spells|Time-locked archive|Conservatory
    `),
    features: list(`
      Shelves of labelled specimen jars|A slowly turning brass orrery|Books that close themselves|
      A cracked summoning circle|A mirror that reflects a different room|
      Glassware bubbling over a cold flame|A blackboard of equations still being written|
      An empty birdcage that sings|A staircase that ends in mid-air|
      A crystal ball on a clawed stand|Animated quills copying a ledger|
      A door frame standing alone in the floor
    `),
    descriptions: list(`
      Loose pages drift in a breeze that has no source.|
      The floor is scorched in a perfect circle.|
      Small objects hover a finger’s width above the tables.|
      Every clock in the room shows a different hour.|
      A broom sweeps the same patch of floor over and over.|
      The room is larger inside than the walls allow.|Colours here are slightly wrong.|
      Your shadow arrives a moment after you do.|A neat label is pinned to every single object.
    `),
    corridors: list(`
      A hall that looks longer from one end than the other.|
      A gallery of portraits that turn to watch.|
      A passage lit by floating motes that keep pace with walkers.|
      A walkway of glass over a field of stars.|
      A corridor where footsteps sound before they fall.|
      A plain white passage with no shadows at all.
    `),
    doors: ['wooden', 'locked', 'secret', 'iron', 'open', 'arcane', 'arcane'],
    sights: list(
      'floating motes of light|pulsing runes|cold white globes|a slowly shifting aurora|' +
        'candles burning downward'
    ),
    sounds: list(
      'a ticking that skips beats|whispered arithmetic|the hum of bound energy|' +
        'a kettle that never boils|glass chiming softly'
    ),
    smells: list('ozone|old parchment|burnt herbs|quicksilver|peppermint'),
    histories: list(`
      The archmage vanished mid-experiment and the wards are still on duty.|
      Rival apprentices fought for the sanctum and neither side won.|
      Each room was built to contain one mistake, and the seals are failing.|
      The owner retired into a painting and left no instructions.|
      It was folded out of nowhere and is slowly folding back.
    `),
    hooks: list(`
      The wizard’s estate is being auctioned, if anyone can retrieve the inventory.|
      Weather over the town has been wrong since the tower lights came back on.|
      A familiar arrives with a plea for help written in its master’s hand.|
      A borrowed spellbook is overdue and the library is coming to collect.|
      Someone has been sending letters from next week.
    `),
  },
  {
    id: 'lair',
    label: 'Dragon’s lair',
    nouns: list('Lair|Roost|Eyrie|Wyrmhold|Den'),
    creatureTypes: ['dragon', 'humanoid', 'elemental', 'monstrosity'],
    environments: ['mountain', 'hill', 'arctic', 'desert'],
    shapes: ['cave', 'cave', 'round', 'pillared', 'u', 'rectangle'],
    purposes: list(`
      Tribute hall|Hatchery|Servants’ warren|Trophy gallery|Roost|Feeding ground|Scorched cavern|
      Treasury approach|Worshippers’ chapel|Egg nursery|Scale polishers’ room|Captives’ pen|
      Tally chamber|Sleeping ledge|Vent shaft|Envoys’ waiting room
    `),
    features: list(`
      Shed scales the size of shields|Claw furrows gouged deep in stone|Melted and fused coins|
      Crude shrines built by worshippers|Charred bones heaped against one wall|
      A ledge overlooking the whole chamber|A broken tooth mounted like a holy relic|
      A nest of warm sand|Statues that used to be adventurers|An enormous gong|
      Carts of unsorted tribute|A throne built to a human size
    `),
    descriptions: list(`
      The stone is glassy, as though it has melted more than once.|
      Offerings are sorted into careful, fearful piles.|Every surface is warm to the touch.|
      Something vast has worn a smooth path across the floor.|
      The servants who live here sleep with their weapons close.|
      A portrait of the wyrm has been painted with great flattery.|
      Coins have trickled into every crack.|The walls still radiate the last burst of breath.|
      A wall of names records everyone who failed to pay.
    `),
    corridors: list(`
      A passage wide enough for something far larger than a person.|
      A scorched tunnel with soot thick on the ceiling.|
      A narrow servants’ run cut into the rock beside the main way.|
      A ramp polished by the passage of a huge belly.|A crevasse crossed by a chain bridge.|
      A hall lined with the shields of the fallen.
    `),
    doors: ['open', 'open', 'stone', 'portcullis', 'secret', 'curtain'],
    sights: list(
      'a sullen orange glow|daylight from a high vent|glints of scattered gold|' +
        'torches held by silent servants|heat shimmer'
    ),
    sounds: list(
      'slow, heavy breathing|coins sliding|a hissing in the walls|wings beating far above|' +
        'a nervous rehearsal of praise'
    ),
    smells: list('smoke|hot metal|reptile musk|singed hair|spoiled meat'),
    histories: list(`
      The wyrm took this mountain a century ago and has collected servants ever since.|
      A young dragon is building a court and needs it to look older than it is.|
      The lair was thought empty until tribute began to be demanded again.|
      Two dragons share it, and each believes the other is a guest.|
      The true owner is dead and a clever servant is keeping up appearances.
    `),
    hooks: list(`
      The next tribute is due, and the village has nothing left to give.|
      A single egg would fetch a fortune, or start a war.|
      An heirloom sword lies somewhere in the hoard.|
      The dragon itself wishes to hire the party, against its own servants.|
      A rival wyrm offers a fortune for proof of weakness.
    `),
  },
  {
    id: 'frost',
    label: 'Frozen halls',
    nouns: list('Glacier|Frostvault|Ice Halls|Rime Keep|White Barrow'),
    creatureTypes: ['elemental', 'beast', 'giant', 'undead'],
    environments: ['arctic', 'mountain'],
    shapes: ['cave', 'octagon', 'diamond', 'rectangle', 'cross'],
    purposes: list(`
      Ice cavern|Frozen throne room|Fur store|Thawing hearth|Meat locker|Snow-choked entry|
      Mirror-ice gallery|Sled dog pens|Aurora chapel|Frozen library|Crevasse crossing|
      Jarl’s feast hall|Ice carver’s studio|Preserved expedition camp
    `),
    features: list(`
      Figures frozen upright in the walls|A hearth that burns with blue fire|
      Icicles hanging like spears|A frozen waterfall|A sled half buried in drift|
      Mammoth tusks arched into a doorway|A thin crust of ice over dark water|
      Furs stacked higher than a person|A banquet preserved in perfect frost|
      An ice statue still dripping|Carved runes rimed with white|A lantern frozen mid-flicker
    `),
    descriptions: list(`
      Your breath freezes and tinkles to the floor.|
      The ice is so clear you can see shapes moving deep inside it.|
      Snow has blown in and recorded every visitor.|
      The floor groans and a long crack shoots away from your feet.|
      Light bounces from every surface and hurts to look at.|
      Everything here stopped at once, a very long time ago.|
      A warm draught has made the walls weep.|Hoarfrost has grown into shapes like feathers.
    `),
    corridors: list(`
      A blue tunnel bored through solid ice.|A slick ramp with a rope hand line.|
      A passage where snow lies knee deep.|A narrow crevasse with walls that creak and shift.|
      A hall of frost-furred pillars.|A trench open to a howling sky.
    `),
    doors: ['open', 'curtain', 'stuck', 'stuck', 'stone', 'wooden', 'secret'],
    sights: list(
      'cold blue light through the ice|aurora ribbons overhead|blinding white drift|' +
        'a single orange fire|deep indigo gloom'
    ),
    sounds: list(
      'groaning ice|a keening wind|the crunch of distant footsteps|a sharp crack like a whip|' +
        'slow singing in an old tongue'
    ),
    smells: list('clean snow|smoked fish|wet fur|pine resin|nothing at all'),
    histories: list(`
      A glacier swallowed a mountain town in a single night.|
      A frost giant jarl built his winter court and has not noticed the centuries.|
      A winter spirit was imprisoned here and the cold is its breath.|
      Explorers found it, mapped half, and ran out of fuel.|
      The last summer king hid here when the seasons turned on him.
    `),
    hooks: list(`
      Winter has not ended, and the cold flows from one doorway.|
      A thawing wall has revealed a living sleeper.|
      A clan will trade safe passage for their stolen ancestor.|
      The ice holds a ship that was lost far out at sea.|
      A rare frost bloom is the only cure, and it opens once a year.
    `),
  },
  {
    id: 'forge',
    label: 'Volcanic forge',
    nouns: list('Forge|Foundry|Caldera|Anvil|Furnace'),
    creatureTypes: ['elemental', 'construct', 'giant', 'humanoid'],
    environments: ['mountain', 'underdark'],
    shapes: ['rectangle', 'octagon', 'pillared', 'ring', 'cave', 'u'],
    purposes: list(`
      Great furnace|Anvil hall|Quenching pool|Mould store|Bellows room|Slag pit|
      Master smith’s chamber|Proving ground|Coal bunker|Lava channel|Rune carving room|
      Armour gallery|Construct assembly|Cooling vault
    `),
    features: list(`
      A river of slow magma|An anvil the size of a cart|Chains carrying crucibles overhead|
      Half-finished iron giants|A great bellows that pumps itself|Racks of white-hot tongs|
      A statue of a smith god with one eye|Pools of cooling slag|
      Stone moulds for weapons of odd shapes|A grate over a roaring shaft|
      A water trough that hisses and spits|A ledger of orders never collected
    `),
    descriptions: list(`
      Heat hits like a wall and the air ripples.|
      Hammer blows ring out in a steady, patient rhythm.|
      Soot covers everything except a few recent handprints.|Red light throws enormous shadows.|
      Sparks drift down like orange snow.|The floor plates are hot enough to smell your boots.|
      Tools hang in perfect order, each in its painted outline.|
      A half-forged blade still glows on the anvil.
    `),
    corridors: list(`
      A basalt gantry above a glowing channel.|A passage with iron plates underfoot.|
      A tunnel where steam jets from cracked pipes.|A broad ramp scored by ore sledges.|
      A hexagonal basalt walkway.|A soot-black stair that rings with each step.
    `),
    doors: ['iron', 'iron', 'stone', 'portcullis', 'locked', 'barred', 'open', 'arcane'],
    sights: list(
      'the red glare of magma|fountains of sparks|dull iron lamps|a white-hot furnace mouth|' +
        'smoke-stained gloom'
    ),
    sounds: list(
      'ringing hammers|roaring bellows|bubbling rock|clanking chains|a long hiss of steam'
    ),
    smells: list('sulphur|hot iron|coal smoke|quenching oil|scorched leather'),
    histories: list(`
      The smiths bound a fire spirit to work the bellows, and it has been counting the days.|
      It armed an empire until the mountain woke.|
      A single artificer built workers who never learned to stop.|
      Fire giants seized it and have been arguing over the master anvil since.|
      One legendary weapon was forged here, and its twin was left unfinished.
    `),
    hooks: list(`
      Only this forge can mend the broken blade.|
      The mountain smokes, and something below is stoking it.|
      Iron soldiers have begun marching out in ranks.|A dwarf clan wants its ancestral anvil back.|
      Weapons sold in the city all bear the mark of a dead foundry.
    `),
  },
  {
    id: 'manor',
    label: 'Haunted manor cellars',
    nouns: list('Manor|House|Estate|Cellars|Hall'),
    creatureTypes: ['undead', 'fiend', 'construct', 'humanoid'],
    environments: ['urban', 'forest'],
    shapes: ['rectangle', 'rectangle', 'l', 't', 'alcoves', 'octagon'],
    purposes: list(`
      Wine cellar|Servants’ hall|Nursery|Portrait gallery|Music room|Dining room|Locked bedroom|
      Laundry|Smoking room|Family chapel|Taxidermy studio|Ballroom|Butler’s pantry|
      Secret laboratory
    `),
    features: list(`
      A grandfather clock stopped at one minute to twelve|
      A harpsichord with one key still sinking|Portraits with freshly painted eyes|
      A rocking chair in gentle motion|Sheets draped over human shapes|
      A doll’s house that copies the manor exactly|
      A long table set for guests who never arrived|Racks of dusty bottles|
      A cold fireplace with a locked box in the flue|A diary with pages torn out|
      Stuffed animals posed at tea|A trunk that thumps once
    `),
    descriptions: list(`
      The wallpaper peels to show older wallpaper, and writing beneath that.|
      A faint perfume follows you around the room.|
      Candles light themselves a moment after you enter.|
      The floorboards creak above when nobody is there.|One chair is free of dust.|
      Every mirror has been covered but one.|
      It is arranged exactly as in the painting outside.|Small muddy handprints climb the wall.
    `),
    corridors: list(`
      A panelled passage lined with family portraits.|A servants’ stair that groans at every step.|
      A long hall with a threadbare runner.|A brick cellar walk between wine racks.|
      A passage behind the walls, with peepholes.|A gallery where curtains billow with no wind.
    `),
    doors: ['wooden', 'wooden', 'locked', 'stuck', 'secret', 'curtain', 'open'],
    sights: list(
      'a single candelabrum|moonlight through shutters|a dying hearth|' +
        'pale figures at the edge of vision|heavy velvet darkness'
    ),
    sounds: list(
      'a distant music box|footsteps on the floor above|a child laughing|the clink of glasses|' +
        'scratching inside the walls'
    ),
    smells: list('mothballs|sour wine|lavender|beeswax polish|mildew'),
    histories: list(`
      The family held one last dinner and were never seen to leave.|
      The lord bargained for his daughter’s life and paid with the household.|
      Each heir has added a room, and nobody has a complete plan.|
      The servants kept the house running long after their own deaths.|
      A collector filled the cellars with cursed curios.
    `),
    hooks: list(`
      The new owner cannot sleep and offers half the contents to anyone who can help.|
      Invitations to a ball have arrived, dated a century ago.|
      A will is hidden somewhere below, and three heirs want it.|
      Lights move through the house every night at the same hour.|
      A missing governess was last seen going down for wine.
    `),
  },
  {
    id: 'jungle',
    label: 'Overgrown ziggurat',
    nouns: list('Ziggurat|Pyramid|Green Temple|Ruins|Step Vault'),
    creatureTypes: ['beast', 'plant', 'monstrosity', 'humanoid'],
    environments: ['forest', 'swamp', 'coastal'],
    shapes: ['rectangle', 'pillared', 'cross', 'diamond', 'ring', 'cave'],
    purposes: list(`
      Sun court|Serpent pit|Calendar chamber|Priest-king’s tomb|Ball court|Seed vault|Idol room|
      Flooded stair|Feather store|Astronomers’ roof|Vine-choked hall|Sacrificial cenote|
      Scribes’ chamber|Jaguar den
    `),
    features: list(`
      Roots as thick as a waist splitting the stone|A golden sun disc hung askew|
      A carved serpent running round the walls|A cenote with green water far below|
      Carnivorous blooms as large as barrels|Stone heads with open mouths|
      A great calendar wheel|Curtains of hanging moss|Nests woven into the rafters|
      A rain channel carved with glyphs|Jade masks on pegs|
      An offering table heaped with rotting fruit
    `),
    descriptions: list(`
      Green light filters through a ceiling of roots.|Insects fall silent as you enter.|
      Bright paint survives wherever the vines have not reached.|
      The air is so wet that the walls steam.|Something heavy slides away through the leaves.|
      Glyphs tell a story that stops at a warning.|
      Butterflies lift from the floor in a sudden cloud.|
      The stones are fitted so closely that not a blade would enter.
    `),
    corridors: list(`
      A steep stair slick with moss.|A passage half blocked by buckling roots.|
      A corbelled tunnel painted with processions.|A causeway across stagnant water.|
      A narrow shaft descending between carved faces.|A collapsed gallery open to the canopy.
    `),
    doors: ['open', 'open', 'stone', 'curtain', 'stuck', 'secret', 'portcullis'],
    sights: list(
      'dappled green light|a single shaft of sun|fireflies|torch smoke and painted gold|' +
        'deep, humid shadow'
    ),
    sounds: list(
      'shrieking birds|the drone of insects|distant drums|dripping leaves|a low feline cough'
    ),
    smells: list('rotting fruit|wet greenery|copal resin|swamp mud|heavy blossom'),
    histories: list(`
      The city emptied in a single season and the forest closed over it.|
      Priest-kings mapped the stars here and saw something coming.|
      The serpent cult was never wiped out, only forgotten.|
      A living forest is slowly digesting the whole structure.|
      Explorers looted the top levels and never found the way down.
    `),
    hooks: list(`
      A rival expedition is already a day ahead.|The calendar stone says the gate opens this week.|
      A village needs the rain idol returned before the crops die.|
      A rare seed in the vault could end a famine.|
      A scholar’s final letter contains only a sketch of this stair.
    `),
  },
  {
    id: 'sunken',
    label: 'Sunken ruins',
    nouns: list('Drowned City|Tide Vaults|Sea Caves|Reef Palace|Deep Halls'),
    creatureTypes: ['aberration', 'monstrosity', 'elemental', 'beast'],
    environments: ['coastal', 'underwater'],
    shapes: ['round', 'cave', 'octagon', 'u', 'ring', 'rectangle'],
    purposes: list(`
      Flooded hall|Pearl beds|Shipwreck hold|Tide pool court|Coral garden|Air pocket refuge|
      Kelp forest|Drowned throne room|Lighthouse foundation|Smugglers’ cove|Brine shrine|
      Anemone nursery|Salt store|Siren’s stage
    `),
    features: list(`
      A ship’s prow jutting through the wall|Giant clam shells|A statue crusted with barnacles|
      A pool that rises and falls with the tide|Fishing nets strung as snares|
      An anchor chain disappearing into the dark|Columns wound with glowing coral|
      Chests swollen shut with salt water|A diving bell lying on its side|
      Rows of drowned lanterns|A mosaic of a great eye under the water|
      Crabs picking over an old skeleton
    `),
    descriptions: list(`
      Ankle-deep water ripples ahead of you, though you are standing still.|
      Salt crusts every surface like snow.|The walls are slick and hung with weed.|
      Light from below the water paints moving patterns on the ceiling.|
      A tide line near the roof shows how little time there is.|
      Fish dart through a doorway that once held glass.|The floor is soft sand hiding hard edges.|
      Something left a long wet trail out of the pool.
    `),
    corridors: list(`
      A flooded passage with a hand span of air at the top.|
      A coral-lined tube that scrapes at clothing.|A marble arcade half full of sand.|
      A tide tunnel that booms with each wave.|A stair descending into black water.|
      A breakwater passage streaming with leaks.
    `),
    doors: ['open', 'open', 'stuck', 'portcullis', 'stone', 'curtain', 'secret'],
    sights: list(
      'rippling blue-green light|phosphorescent plankton|murky water|' +
        'daylight through a cracked dome|the lure of a single pale glow'
    ),
    sounds: list(
      'the boom of surf|a steady drip|haunting distant song|clicking and bubbling|' +
        'stone grinding under pressure'
    ),
    smells: list('brine|rotting kelp|old fish|wet rust|sharp iodine'),
    histories: list(`
      The city slid into the sea after its queen broke a promise to the tides.|
      A sea cult sank its own temple to be closer to what it worships.|
      Pirates used the caves until the caves objected.|
      At the lowest tide of the year the ruins rise for one night.|
      A magical barrier kept the water out for centuries and is now failing.
    `),
    hooks: list(`
      Fishing boats are being dragged under near the reef.|
      The lowest tide in a generation is three days away.|
      A merfolk envoy asks for help that only air-breathers can give.|
      A salvage map marks a cargo no one will name.|Sailors hear their drowned friends singing.
    `),
  },
  {
    id: 'infernal',
    label: 'Infernal breach',
    nouns: list('Pit|Breach|Abyss|Black Gate|Cinder Court'),
    creatureTypes: ['fiend', 'undead', 'aberration', 'monstrosity'],
    environments: ['underdark', 'desert'],
    shapes: ['diamond', 'ring', 'cross', 'octagon', 'cave', 'pillared'],
    purposes: list(`
      Contract archive|Torment gallery|Soul furnace|Devil’s audience chamber|Larval pens|
      Obsidian chapel|Weighing room|Gate antechamber|Cultists’ barracks|Chain forge|
      Feast of ashes|Bargaining table|Fallen angel’s cell|Pit of whispers
    `),
    features: list(`
      A rift leaking red light|Chains rising into nowhere|A desk piled with signed contracts|
      Iron cages swinging over a drop|A throne of fused weapons|Faces pressing out of the walls|
      A pentagram still smouldering|Black candles that drip upward|
      A scale holding a single feather|A well that answers questions|
      Banners stitched from unknown hide|A mirror showing your worst day
    `),
    descriptions: list(`
      The room is hot, yet your skin prickles with cold.|
      Whispers offer small, reasonable favours.|
      The geometry makes your eyes slide away from the corners.|
      Ash falls gently from an unseen sky.|The floor pulses like something breathing.|
      Your name is already written on the wall.|
      Everything is arranged with bureaucratic neatness.|
      Distant screaming stops the moment you listen for it.
    `),
    corridors: list(`
      A bridge of black glass over a red void.|A passage whose walls sweat warm oil.|
      A colonnade of horned statues.|A stair that seems to have more steps going up.|
      A tunnel ribbed like the inside of a beast.|A hall where every door looks the same.
    `),
    doors: ['iron', 'iron', 'arcane', 'locked', 'barred', 'open', 'secret'],
    sights: list(
      'a baleful red glow|black flames|flickering sickly yellow light|lightning with no thunder|' +
        'absolute darkness that pushes back'
    ),
    sounds: list(
      'murmured bargains|rattling chains|a heartbeat in the floor|far-off wailing|polite laughter'
    ),
    smells: list('brimstone|burnt sugar|scorched flesh|hot iron|funeral lilies'),
    histories: list(`
      A summoner opened a door for one guest and could not close it.|
      A kingdom paid for victory with a plot of land, and this is it.|
      The breach was sealed by seven wardens, and six have died.|
      A devil runs it as a lawful business and wants no trouble.|
      Two rival fiends contest it, and either would welcome allies.
    `),
    hooks: list(`
      A contract falls due at midnight and the signer wants out.|
      The last warden is dying and needs successors.|Crops within a mile have turned black.|
      A friend’s soul is filed somewhere below.|A fiend offers payment to remove its rival.
    `),
  },
  {
    id: 'feywild',
    label: 'Fey hollow',
    nouns: list('Hollow|Thicket|Mound|Court|Glade'),
    creatureTypes: ['fey', 'plant', 'beast', 'monstrosity'],
    environments: ['forest', 'grassland'],
    shapes: ['round', 'cave', 'diamond', 'ring', 'cross', 'cave'],
    purposes: list(`
      Mushroom ring|Revel hall|Thorn maze|Moonlit pool|Seelie parlour|Hag’s kitchen|Root library|
      Lost things room|Sleeping bower|Riddle stone|Beehive throne|Wishing well|
      Changeling nursery|Toll bridge
    `),
    features: list(`
      A circle of red-capped toadstools|A tree growing downward from the ceiling|
      Lanterns holding captive moonbeams|A banquet that looks far too good|
      A talking door knocker|Thorn walls heavy with berries|A swing hung from nothing visible|
      Thousands of missing buttons and keys|A stream flowing uphill|
      A sleeping figure crowned with flowers|A signpost pointing in seven directions|
      A music box as large as a cart
    `),
    descriptions: list(`
      It is summer here, whatever the season outside.|Time feels thick and sweet.|
      The flowers turn to watch you pass.|Laughter comes from just behind you.|
      Colours are so bright that they ache.|The room rearranges itself when you blink.|
      A polite sign asks you to give no names.|Your reflection waves first.
    `),
    corridors: list(`
      A tunnel of interwoven branches.|A path of white pebbles that moves.|
      A passage through the hollow of a fallen giant tree.|
      A lane of bluebells under an indoor sky.|A winding burrow lined with soft moss.|
      A bridge of living roots.
    `),
    doors: ['open', 'open', 'curtain', 'arcane', 'secret', 'wooden', 'stuck'],
    sights: list(
      'golden afternoon light|drifting fireflies|silver moonglow|rainbow mist|' +
        'soft green twilight'
    ),
    sounds: list(
      'fiddle music|giggling|birdsong that forms words|wind chimes|your own voice repeating you'
    ),
    smells: list('honeysuckle|ripe plums|fresh bread|crushed mint|sweet decay'),
    histories: list(`
      A door to the fey realm was left ajar beneath an old oak.|
      An exiled archfey rebuilt a court from memory, with mistakes.|
      A hag runs it as a shop where memories are the coin.|
      Children have played here for generations, and some stayed.|
      Two courts meet here each year to settle grudges by contest.
    `),
    hooks: list(`
      A child has come back thirty years older, or has not come back at all.|
      The harvest has been stolen overnight, one grain at a time.|
      The party is invited to a wedding it is unwise to refuse.|
      A villager traded away her name and wants it returned.|
      Music from the hill has set the whole town dancing.
    `),
  },
  {
    id: 'clockwork',
    label: 'Clockwork vault',
    nouns: list('Engine|Mechanism|Vault|Orrery|Gearworks'),
    creatureTypes: ['construct', 'elemental', 'humanoid', 'ooze'],
    environments: ['urban', 'mountain'],
    shapes: ['octagon', 'round', 'ring', 'rectangle', 'cross', 'pillared'],
    purposes: list(`
      Gear hall|Mainspring chamber|Assembly line|Calibration room|Oil reservoir|Inventor’s study|
      Scrap heap|Pendulum shaft|Automaton barracks|Punch card archive|Steam boiler room|
      Deposit box vault|Lens workshop|Control room
    `),
    features: list(`
      Gears the height of a house, slowly turning|A pendulum sweeping across the floor|
      Brass pipes rattling with pressure|A wall of numbered dials|
      Half-assembled automatons on hooks|A conveyor still carrying parts|
      A giant clock face set into the floor|Shelves of wound keys|
      A mechanical songbird in a glass dome|Levers labelled in an unknown shorthand|
      A rail for a travelling crane|Stacks of punched brass cards
    `),
    descriptions: list(`
      The whole room advances one notch every minute.|
      Everything is polished, oiled and exactly aligned.|
      A sweeping arm carefully removes your footprints.|Steam clouds hide the upper gantries.|
      The floor is made of interlocking plates that shift.|
      A bell rings and every machine pauses as if listening.|
      Spare hands, eyes and jaws are sorted into trays.|
      Somewhere a spring is slipping, again and again.
    `),
    corridors: list(`
      A walkway between meshing gears.|A brass tube passage that hums.|
      A moving floor that runs one way.|A catwalk over an ocean of cogs.|
      A gallery of ticking glass cases.|A narrow service duct slick with oil.
    `),
    doors: ['iron', 'iron', 'locked', 'portcullis', 'arcane', 'open', 'secret'],
    sights: list(
      'gleaming brass under gas lamps|blue sparks|clouds of white steam|' +
        'a regular red warning lamp|oily gloom'
    ),
    sounds: list(
      'relentless ticking|hissing steam|clattering chains|a chime on the quarter hour|' +
        'whirring springs'
    ),
    smells: list('machine oil|hot brass|coal smoke|ozone|metal polish'),
    histories: list(`
      A gnomish guild built the perfect bank and lost the combination.|
      The inventor made a machine to run the vault and it promoted itself.|
      It was designed to count down to something, and is nearly finished.|
      A vault for dangerous ideas, each sealed in brass.|
      The maintenance constructs have kept working for three hundred years.
    `),
    hooks: list(`
      The great clock beneath the city is running backwards.|
      A client needs one deposit box opened, no questions asked.|
      Automatons are stealing scrap from every smithy in town.|
      The inventor’s heir holds half the key and wants the other half.|
      A countdown has started, and nobody knows what happens at zero.
    `),
  },
];

export const getTheme = (id: string): DungeonTheme =>
  DUNGEON_THEMES.find(theme => theme.id === id) ?? DUNGEON_THEMES[0]!;
