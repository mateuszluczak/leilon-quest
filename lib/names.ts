// Faerûn-appropriate name data for Leilon citizens (Sword Coast, 1492 DR)

export type Race = "human" | "gnome" | "dwarf" | "elf" | "half-elf" | "halfling" | "lizardfolk" | "tiefling";
export type Gender = "male" | "female";

// ── Name pools ────────────────────────────────────────────────────

function familyNames(roots: string, endings: string): string[] {
  const suffixes = endings.split(" ");
  return roots.split(" ").flatMap(root => suffixes.map(suffix => root + suffix));
}

const NAMES: Record<Race, { male: string[]; female: string[]; surnames: string[] }> = {
  human: {
    male: [
      "Aldric","Bram","Caelar","Calder","Caspian","Cormac","Davin","Draven","Edric","Eldon",
      "Faric","Ferris","Finn","Gareth","Gordan","Graydon","Hadric","Halder","Harwick","Isen",
      "Ivar","Jarvis","Jorun","Kael","Kiran","Lander","Larren","Loric","Marek","Merric",
      "Morten","Nast","Nolan","Orin","Orvyn","Oswin","Paerun","Perrin","Petyr","Quinn",
      "Ralek","Rennard","Rodric","Ruric","Sandor","Storn","Sven","Taran","Tomas","Turvin",
      "Uther","Ulric","Valdric","Varis","Vorik","Wendel","Wulfgar","Yarren","Aldis","Beric",
      "Brennan","Casimer","Dain","Edrin","Halvar","Kevrath","Rolen","Xander",
      "Alden","Alton","Arlen","Bastian","Beckett","Cedric","Corin","Dorian",
      "Eamon","Emeric","Evander","Felix","Garran","Gideon","Harlan","Hugo",
      "Jory","Kit","Leofric","Lucan","Magnus","Mathis","Niall","Oren",
      "Piers","Robin","Rufus","Silas","Tobias","Vaughn","Wilfred","Yorick",
    ],
    female: [
      "Aelindra","Alys","Aryn","Ayla","Britta","Bryn","Calla","Cara","Catrin","Cressida",
      "Delia","Dalla","Dwyn","Elara","Emra","Eryn","Farra","Fayla","Fiona","Gala",
      "Gwen","Gwynna","Hara","Helsa","Hilde","Ilira","Inna","Irena","Jana","Jorra",
      "Kaya","Kessa","Kira","Lena","Lorra","Lyra","Marta","Merra","Mira","Nessa",
      "Nora","Nessia","Ola","Olwen","Orra","Petra","Pella","Prella","Reva","Rella",
      "Rhena","Sela","Selah","Sorra","Tarra","Tilda","Tova","Una","Ulma","Urra",
      "Vera","Vessa","Vorra","Wenna","Wyla","Wynne","Adara","Brekka","Eria","Falla",
      "Agnes","Alina","Anwen","Beatrice","Briony","Cecily","Clara","Della",
      "Edith","Elspeth","Esme","Flora","Freya","Giselle","Harriet","Helena",
      "Imogen","Iris","Isolde","Jocelyn","Linnea","Mabel","Marian","Nell",
      "Opal","Rosamund","Sabine","Sylvie","Thalia","Viola","Willow","Yvette",
    ],
    surnames: [
      "Amblecrown","Amber","Barleycorn","Blackstone","Brightwater","Coldwater","Copperhand",
      "Dawnmantle","Driftwood","Embers","Elmsorrow","Fairwind","Frostmantle","Goldthwaite",
      "Graymantle","Hawkwood","Hillcrest","Ironbrace","Ironforge","Jastyn","Kettrick",
      "Leafwhisper","Longstride","Moorfield","Morlan","Nestron","Nightsong","Oakhurst",
      "Oakenfield","Perreck","Quicksilver","Riversong","Rowanmere","Silverstone","Stormwind",
      "Thornwall","Turnbrook","Underwood","Underbough","Valdris","Vane","Westbrook",
      "Whitecliff","Yarwick","Ashford","Cresthollow","Dunmore","Edgewood","Farbrook",
      "Greyhollow","Hartwell","Ironvale","Kendmoor","Lochport","Millhaven","Northwood",
      ...familyNames(
        "Alder Ash Black Briar Brent Cold Crow Dun East Fair Fox Glen Grey Hart Hazel High Kings Lang Low Nor Moss Oak Raven Red South Thorn West White Whit Willow",
        "bank bridge brook bury dale field ford hall haven hill holt hurst land ley marsh mere mill moor ridge ton vale ward water well wick wood",
      ),
      "Baker","Bell","Bowman","Brewer","Carter","Chandler","Cooper","Draper",
      "Fletcher","Fuller","Harper","Mason","Mercer","Miller","Porter","Potter",
      "Sawyer","Shepherd","Tanner","Thatcher","Turner","Weaver","Wheeler","Wright",
    ],
  },

  gnome: {
    male: [
      "Alston","Boddynock","Burgell","Dimble","Eldon","Erky","Fonkin","Frug",
      "Gerbo","Gimble","Glim","Jebeddo","Kellen","Namfoodle","Orryn","Roondar",
      "Seebo","Sindri","Warryn","Wrenn","Zook","Brin","Corbin","Dabble",
      "Fizzik","Garrin","Jori","Kipper","Nim","Perrit","Tibbin","Wizzle",
    ],
    female: [
      "Bimpnottin","Breena","Caramip","Carlin","Donella","Duvamil","Ella","Ellyjobell",
      "Ellywick","Lilli","Loopmottin","Lorilla","Mardnab","Nissa","Nyx","Oda",
      "Orla","Roywyn","Shamil","Tana","Waywocket","Zanna","Sylla","Pim",
      "Brilla","Cinna","Dotti","Fizzi","Gilly","Ketta","Mina","Tillie",
    ],
    surnames: [
      ...familyNames(
        "Amber Brass Bright Copper Crystal Fiddle Flint Jade Glimmer Gold Nimble Quick Silver Clock Spring Tinker Twinkle",
        "bell bolt button cog gear gem key lock pin spark spindle whistle",
      ),
      "Scalesweep","Beren","Daergel","Folkor","Nackle","Timbers","Turen",
    ],
  },

  dwarf: {
    male: [
      "Balin","Bifur","Bofur","Bromdar","Dain","Durgin","Dwalin","Fargrim","Gloin",
      "Grimli","Helkyn","Kagain","Malak","Norbus","Nori","Oin","Orsik","Rurik",
      "Storak","Tordek","Uldar","Vadrig","Warkyn","Brottor","Eberk","Gunndar","Harbek",
      "Bardek","Borin","Brannik","Dolgrim","Dorin","Drustan","Faldur","Garrek",
      "Hrold","Keldan","Morgran","Narvi","Orgrim","Skald","Torvik","Ulfar",
    ],
    female: [
      "Ama","Artin","Audhild","Balifra","Dagnal","Diesa","Eldeth","Falkrunn","Finellen",
      "Gunnloda","Gurdis","Helja","Hlin","Kathra","Liftrasa","Mardred","Riswynn","Sannl",
      "Torbera","Torgga","Vistra","Bruenor","Ghelda","Herra","Ilda",
      "Anja","Bera","Brynja","Dagrun","Eira","Freydis","Grenda","Halla",
      "Inga","Kelda","Magda","Ragna","Sigrid","Thora","Ulla","Ylva",
    ],
    surnames: [
      "Ironhelm","Stoneback","Deepdelver","Rockfist","Copperbeard","Hammerstone",
      "Boulderfoot","Gravelmantle","Stoutaxe","Forgeborn","Coalmantle","Brightforge",
      "Ironvein","Goldseam","Deeprock","Axebreaker","Coppercloak","Ironmantle",
      ...familyNames(
        "Amber Bronze Cinder Flint Frost Gold Granite Iron Mithral Onyx Rune Silver Slate Steel Stone Storm",
        "anvil axe beard brand brow crest fist hammer heart helm shield song",
      ),
    ],
  },

  "half-elf": {
    male: [
      "Adran","Arannis","Beiro","Carric","Erdan","Galinndan","Hadarai","Heian","Himo",
      "Immeral","Ivellios","Laucian","Mindartis","Paelias","Quarion","Riardon","Rolen",
      "Soveliss","Thamior","Tharivol","Theren","Varis","Zylvar","Aelar","Leosin",
      "Aerin","Arlen","Brennor","Caelen","Darion","Elian","Fenn","Galen",
      "Irian","Jareth","Kyran","Lorian","Renan","Soren","Tariel","Valen",
    ],
    female: [
      "Adrie","Althaea","Anastrianna","Andraste","Bethrynna","Caelynn","Drusilia","Enna",
      "Felosial","Ielenia","Jelenneth","Leshanna","Lia","Naivara","Quelenna","Sariel",
      "Shanairra","Shava","Silaqui","Theirastra","Aelindra","Lorelei","Meliara","Nyssa",
      "Adela","Amara","Arwen","Brisa","Celene","Elowen","Evelyn","Ilana",
      "Keira","Lineth","Mira","Nerys","Rina","Selene","Talia","Yara",
    ],
    surnames: [
      "Silverleaf","Moonwhisper","Starweaver","Dawnsong","Brightblade",
      "Windwhisper","Twilightmantle","Dawnblossom","Evensky","Leafsong",
      ...familyNames(
        "Ash Aspen Dawn Evening Fern Grey Hazel Laurel Maple Mist Moon Rose Silver Sky Summer Willow",
        "brook crest dale fall glade grove hill lake mere vale watch wood",
      ),
    ],
  },

  halfling: {
    male: [
      "Alton","Ander","Cade","Corrin","Eldon","Errich","Finnan","Garret","Lindal",
      "Lyle","Merric","Milo","Osborn","Perrin","Reed","Roscoe","Wellby","Bobbin",
      "Brindle","Cob","Doddle","Fitch","Gorbo","Jasper","Kelp","Lob","Moss",
      "Bertie","Bilby","Bran","Cobby","Derry","Digby","Fenton","Hamish",
      "Hob","Jory","Ludo","Odo","Otis","Pip","Rufus","Toby",
    ],
    female: [
      "Andry","Bree","Callie","Cora","Euphemia","Jillian","Kithri","Lavinia","Lidda",
      "Merla","Nedda","Paela","Portia","Seraphina","Shaena","Trym","Vani","Verna",
      "Dimple","Fenna","Gillie","Henna","Ilba","Jinny","Kirra","Lolly","Minty",
      "Bess","Bonnie","Daisy","Dora","Elsie","Goldie","Hattie","Hazel",
      "Maisie","Molly","Pippa","Poppy","Primrose","Rosie","Tansy","Winnie",
    ],
    surnames: [
      "Brushgather","Goodbarrel","Greenbottle","Hilltopple","Leagallow","Tealeaf",
      "Thorngage","Tosscobble","Underbough","High-Hill","Littlefoot","Muddybank",
      "Nettlebottom","Oakapple","Pebbleskip","Quickfingers","Rushfoot",
      ...familyNames(
        "Apple Berry Bramble Butter Clover Daisy Ginger Goose Hazel Honey Maple Merry Pippin Plum Poppy Thistle",
        "bank basket bell brook cake field foot hill pot sprig top wick",
      ),
    ],
  },

  elf: {
    male: [
      "Aerdeth","Aerindel","Aelar","Arannis","Carric","Erdan","Galinndan","Heian","Iliphar",
      "Immeral","Ivellios","Laucian","Leosin","Mindartis","Paelias","Quarion","Riardon",
      "Soveliss","Thamior","Tharivol","Theren","Varis","Zylvar","Aerandel","Caladrel",
      "Eldrin","Fenwick","Iefyr","Lucan","Rolen","Talindra","Xanaphia","Zylvan",
      "Aerendyl","Aramil","Caerith","Daeron","Elarion","Faelar","Galadir","Ithilion",
      "Laerion","Melian","Naeril","Orym","Saelion","Thalion","Vaelis","Yriel",
    ],
    female: [
      "Adrie","Althaea","Anastrianna","Andraste","Bethrynna","Caelynn","Drusilia","Enna",
      "Felosial","Ielenia","Jelenneth","Leshanna","Lia","Naivara","Quelenna","Sariel",
      "Shanairra","Shava","Silaqui","Theirastra","Aelindra","Lorelei","Meliara","Nyssa",
      "Caladwen","Elara","Faerindel","Idhreniel","Maeral","Naeris","Sylara","Umiril",
      "Aelwen","Amarië","Anoriel","Calithra","Elaria","Eleniel","Faelwen","Ilyana",
      "Lirael","Maelis","Nimriel","Orithil","Saelira","Tinueth","Vaelora","Yaviel",
    ],
    surnames: [
      "Brightleaf","Dawndancer","Dawnsong","Leafdancer","Moonshadow","Moonwhisper",
      "Silverleaf","Starweave","Starweaver","Sunmantle","Twilightveil","Windsong",
      "Evenshire","Goldpetal","Mistwalker","Nightbloom","Riversong","Spiritwood",
      ...familyNames(
        "Autumn Crystal Dawn Dream Frost Golden Mist Moon Night Rain Silver Spring Star Sun Twilight Winter",
        "bloom dancer dew flower leaf light shadow song veil walker whisper wing",
      ),
    ],
  },

  lizardfolk: {
    male: [
      "Aryte","Baeshra","Darastrix","Garurt","Hishna","Jhank","Kes","Krauthen",
      "Makuth","Othokent","Rezmer","Sauriv","Thurkear","Verth","Wiskth","Zoth",
      "Skah","Kraugh","Ssith","Xask","Ruuth","Thissik","Varax","Yssith",
      "Aksar","Chakk","Draz","Ekth","Garsh","Hissak","Ikth","Kraz",
      "Osk","Rhask","Sekh","Tashek","Usk","Vark","Xesh","Zhak",
    ],
    female: [
      "Aethon","Brith","Cashee","Driss","Ehput","Faess","Ghil","Heth",
      "Ihrith","Jheri","Kasthyr","Lint","Mereek","Nseth","Oss","Perra",
      "Quiss","Reth","Ssarak","Trissk","Uliss","Verak","Xissa","Zireth",
      "Asha","Chiss","Dresh","Eshka","Fiss","Hessa","Ishek","Kesh",
      "Meesh","Niska","Oshra","Sesha","Tiss","Vesha","Xara","Ziss",
    ],
    surnames: [
      "Scalebright","Stoneclaw","Murkwater","Swampborn","Ironskin",
      "Coldblood","Marshwalker","Deeppool","Stonescale","Rivermaw",
      "Bogstrider","Fernpath","Mudclaw","Reedhide","Wetstone",
      ...familyNames(
        "Amber Black Bog Bone Clay Deep Flint Green Marsh Moss Mud Reed River Sand Shell Stone",
        "claw crest eye fang fin foot hide jaw scale spine tail tooth",
      ),
    ],
  },

  tiefling: {
    male: [
      "Akmenos","Amnon","Barakas","Damakos","Ekemon","Iados","Kairon","Leucis",
      "Melech","Mordai","Morthos","Pelaios","Skamos","Therai","Zyrvan","Calix",
      "Amon","Azriel","Bael","Cassian","Dantalion","Erevan","Ezren","Ithuriel",
      "Lazar","Malach","Nerez","Orias","Rakiel","Sevran","Vex","Zephan",
    ],
    female: [
      "Akta","Anakis","Bryseis","Criella","Damaia","Ea","Kallista","Lerissa",
      "Makaria","Nemeia","Orianna","Phelaia","Rieta","Pyraxis","Xanathos","Zelvara",
      "Astra","Azara","Belith","Calista","Ember","Evelis","Ilyra","Lilith",
      "Mercy","Nerezza","Nyx","Odessa","Reverie","Vesper","Xavia","Zora",
    ],
    surnames: [
      "Duskshroud","Ashmantle","Emberveil","Nightthorn","Shadowborn","Ashveil",
      "Cindervale","Darkmantle","Emberscar","Flameborn","Grimveil","Hellshorn",
      ...familyNames(
        "Ash Black Blood Cinder Crimson Dark Dusk Ember Flame Frost Night Raven Scarlet Shadow Smolder Vesper Sable",
        "bane born brand crest fall heart mark scar shade shroud thorn veil",
      ),
    ],
  },
};

// ── Helpers ───────────────────────────────────────────────────────

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function rollRace(): Race {
  const r = Math.random();
  if (r < 0.80) return "human";
  if (r < 0.82) return "gnome";
  if (r < 0.87) return "dwarf";
  if (r < 0.90) return "elf";
  if (r < 0.93) return "half-elf";
  if (r < 0.96) return "halfling";
  if (r < 0.98) return "tiefling";
  return "lizardfolk";
}

export function rollGender(): Gender {
  return Math.random() < 0.5 ? "male" : "female";
}

export function rollAge(): number {
  const r = Math.random();
  if (r < 0.08) return Math.floor(Math.random() * 13);      // 0–12  child
  if (r < 0.16) return 13 + Math.floor(Math.random() * 4);  // 13–16 teen
  if (r < 0.88) return 17 + Math.floor(Math.random() * 48); // 17–64 adult
  return 65 + Math.floor(Math.random() * 15);               // 65–79 elder
}

export function rollRole(_age: number, _gender: Gender): "citizen" {
  return "citizen";
}

type Identity = { firstName: string; lastName: string };

function leastUsed(pool: string[], people: Identity[], field: keyof Identity, recent: string[]): string {
  const counts = new Map<string, number>();
  for (const person of people) {
    const key = person[field].trim().toLowerCase();
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  // Prefer unused names, then spread repeats evenly once the pool runs out.
  let minimum = Infinity;
  const candidates: string[] = [];
  const excluded = new Set(recent.map(name => name.trim().toLowerCase()));
  for (const name of new Set(pool)) {
    if (excluded.has(name.toLowerCase())) continue;
    const count = counts.get(name.toLowerCase()) ?? 0;
    if (count < minimum) {
      minimum = count;
      candidates.length = 0;
    }
    if (count === minimum) candidates.push(name);
  }
  return candidates.length ? pick(candidates) : leastUsed(pool, people, field, []);
}

export function pickFirstName(race: Race, gender: Gender, people: Identity[] = [], recent: string[] = []): string {
  return leastUsed(NAMES[race][gender], people, "firstName", recent);
}

export function pickLastName(race: Race, people: Identity[] = [], recent: string[] = []): string {
  return leastUsed(NAMES[race].surnames, people, "lastName", recent);
}

// ── NPC gender / race inference ───────────────────────────────────
// Hardcoded overrides for known NPCs; others fall back to heuristics

const KNOWN_NPC_GENDERS: Record<string, Gender> = {
  Grizzelda: "female",
  Merrygold: "female",
  Pinchwit:  "female",
};

const KNOWN_NPC_RACES: Record<string, Race> = {
  "Sylla Scalesweep": "gnome",
  "Silla Scalesweep": "gnome",
  "Grizzelda Copperwraught": "dwarf",
  "Pinchwit Wigglehoof":     "halfling",
};

const FEMALE_SUFFIXES = ["a", "ia", "na", "ra", "da", "ella", "etta", "yn", "lyn", "ine", "ise", "gold"];

export function inferNpcGender(firstName: string): Gender {
  if (KNOWN_NPC_GENDERS[firstName]) return KNOWN_NPC_GENDERS[firstName];
  const fn = firstName.toLowerCase();
  if (FEMALE_SUFFIXES.some((s) => fn.endsWith(s))) return "female";
  return "male";
}

export function inferNpcRace(fullName: string): Race {
  if (KNOWN_NPC_RACES[fullName]) return KNOWN_NPC_RACES[fullName];
  return "human";
}

// ── Race-based age thresholds ─────────────────────────────────────

const ELDER_AGE: Record<string, number> = {
  human:      65,
  "half-elf": 100,
  halfling:   120,
  lizardfolk: 65,
  tiefling:   65,
  dwarf:      150,
  elf:        300,
};

function elderAge(race: string): number {
  return ELDER_AGE[race] ?? 65;
}

// ── canWork helper (shared across client & server) ────────────────

export function hasWorkingHealth(status: string) {
  return status === "healthy" || status === "exhausted";
}

type WorkerCandidate = { status: string; age: number; role: string; race: string; away?: number; draft?: number; offDuty?: number };

export function canWork(citizen: WorkerCandidate): boolean {
  return !citizen.offDuty && holdsWorkerSlot(citizen);
}

// A missed shift doesn't release the worker's place to another resident.
export function holdsWorkerSlot(citizen: WorkerCandidate): boolean {
  return (
    citizen.role === "citizen" &&
    hasWorkingHealth(citizen.status) &&
    !citizen.away &&
    citizen.draft !== 1 &&
    citizen.age >= 14 &&
    citizen.age < elderAge(citizen.race)
  );
}

export function citizenLocationLabel(citizen: { status: string; away: number; buildingName: string | null; role: string; age: number; race: string }): string {
  if (citizen.status === "dead") return "Buried at Graveyard";
  if (citizen.away) return "Out of town";
  if (citizen.buildingName) return `At ${citizen.buildingName}`;
  if (citizen.role === "homemaker") return "Home";
  if (citizen.age < 14) return "At play";
  if (citizenTypeLabel(citizen) === "Elder") return "Retired";
  return "Unassigned";
}

export function citizenTypeLabel(citizen: { role: string; age: number; race: string }): string {
  if (citizen.role === "notable") return "Notable";
  if (citizen.age < 14)                      return "Child";
  if (citizen.age >= elderAge(citizen.race)) return "Elder";
  return "Citizen";
}

export function isNamedRace(race: string): race is Race {
  return Object.hasOwn(NAMES, race);
}
