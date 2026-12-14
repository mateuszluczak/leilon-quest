// Faerûn-appropriate name data for Leilon citizens (Sword Coast, 1492 DR)

export type Race = "human" | "dwarf" | "elf" | "half-elf" | "halfling" | "lizardfolk" | "tiefling";
export type Gender = "male" | "female";

// ── Name pools ────────────────────────────────────────────────────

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
    ],
    female: [
      "Aelindra","Alys","Aryn","Ayla","Britta","Bryn","Calla","Cara","Catrin","Cressida",
      "Delia","Dalla","Dwyn","Elara","Emra","Eryn","Farra","Fayla","Fiona","Gala",
      "Gwen","Gwynna","Hara","Helsa","Hilde","Ilira","Inna","Irena","Jana","Jorra",
      "Kaya","Kessa","Kira","Lena","Lorra","Lyra","Marta","Merra","Mira","Nessa",
      "Nora","Nessia","Ola","Olwen","Orra","Petra","Pella","Prella","Reva","Rella",
      "Rhena","Sela","Selah","Sorra","Tarra","Tilda","Tova","Una","Ulma","Urra",
      "Vera","Vessa","Vorra","Wenna","Wyla","Wynne","Adara","Brekka","Eria","Falla",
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
    ],
  },

  dwarf: {
    male: [
      "Balin","Bifur","Bofur","Bromdar","Dain","Durgin","Dwalin","Fargrim","Gloin",
      "Grimli","Helkyn","Kagain","Malak","Norbus","Nori","Oin","Orsik","Rurik",
      "Storak","Tordek","Uldar","Vadrig","Warkyn","Brottor","Eberk","Gunndar","Harbek",
    ],
    female: [
      "Ama","Artin","Audhild","Balifra","Dagnal","Diesa","Eldeth","Falkrunn","Finellen",
      "Gunnloda","Gurdis","Helja","Hlin","Kathra","Liftrasa","Mardred","Riswynn","Sannl",
      "Torbera","Torgga","Vistra","Bruenor","Ghelda","Herra","Ilda",
    ],
    surnames: [
      "Ironhelm","Stoneback","Deepdelver","Rockfist","Copperbeard","Hammerstone",
      "Boulderfoot","Gravelmantle","Stoutaxe","Forgeborn","Coalmantle","Brightforge",
      "Ironvein","Goldseam","Deeprock","Axebreaker","Coppercloak","Ironmantle",
    ],
  },

  "half-elf": {
    male: [
      "Adran","Arannis","Beiro","Carric","Erdan","Galinndan","Hadarai","Heian","Himo",
      "Immeral","Ivellios","Laucian","Mindartis","Paelias","Quarion","Riardon","Rolen",
      "Soveliss","Thamior","Tharivol","Theren","Varis","Zylvar","Aelar","Leosin",
    ],
    female: [
      "Adrie","Althaea","Anastrianna","Andraste","Bethrynna","Caelynn","Drusilia","Enna",
      "Felosial","Ielenia","Jelenneth","Leshanna","Lia","Naivara","Quelenna","Sariel",
      "Shanairra","Shava","Silaqui","Theirastra","Aelindra","Lorelei","Meliara","Nyssa",
    ],
    surnames: [
      "Silverleaf","Moonwhisper","Starweaver","Dawnsong","Brightblade",
      "Windwhisper","Twilightmantle","Dawnblossom","Evensky","Leafsong",
    ],
  },

  halfling: {
    male: [
      "Alton","Ander","Cade","Corrin","Eldon","Errich","Finnan","Garret","Lindal",
      "Lyle","Merric","Milo","Osborn","Perrin","Reed","Roscoe","Wellby","Bobbin",
      "Brindle","Cob","Doddle","Fitch","Gorbo","Jasper","Kelp","Lob","Moss",
    ],
    female: [
      "Andry","Bree","Callie","Cora","Euphemia","Jillian","Kithri","Lavinia","Lidda",
      "Merla","Nedda","Paela","Portia","Seraphina","Shaena","Trym","Vani","Verna",
      "Dimple","Fenna","Gillie","Henna","Ilba","Jinny","Kirra","Lolly","Minty",
    ],
    surnames: [
      "Brushgather","Goodbarrel","Greenbottle","Hilltopple","Leagallow","Tealeaf",
      "Thorngage","Tosscobble","Underbough","High-Hill","Littlefoot","Muddybank",
      "Nettlebottom","Oakapple","Pebbleskip","Quickfingers","Rushfoot",
    ],
  },

  elf: {
    male: [
      "Aerdeth","Aerindel","Aelar","Arannis","Carric","Erdan","Galinndan","Heian","Iliphar",
      "Immeral","Ivellios","Laucian","Leosin","Mindartis","Paelias","Quarion","Riardon",
      "Soveliss","Thamior","Tharivol","Theren","Varis","Zylvar","Aerandel","Caladrel",
      "Eldrin","Fenwick","Iefyr","Lucan","Rolen","Talindra","Xanaphia","Zylvan",
    ],
    female: [
      "Adrie","Althaea","Anastrianna","Andraste","Bethrynna","Caelynn","Drusilia","Enna",
      "Felosial","Ielenia","Jelenneth","Leshanna","Lia","Naivara","Quelenna","Sariel",
      "Shanairra","Shava","Silaqui","Theirastra","Aelindra","Lorelei","Meliara","Nyssa",
      "Caladwen","Elara","Faerindel","Idhreniel","Maeral","Naeris","Sylara","Umiril",
    ],
    surnames: [
      "Brightleaf","Dawndancer","Dawnsong","Leafdancer","Moonshadow","Moonwhisper",
      "Silverleaf","Starweave","Starweaver","Sunmantle","Twilightveil","Windsong",
      "Evenshire","Goldpetal","Mistwalker","Nightbloom","Riversong","Spiritwood",
    ],
  },

  lizardfolk: {
    male: [
      "Aryte","Baeshra","Darastrix","Garurt","Hishna","Jhank","Kes","Krauthen",
      "Makuth","Othokent","Rezmer","Sauriv","Thurkear","Verth","Wiskth","Zoth",
      "Skah","Kraugh","Ssith","Xask","Ruuth","Thissik","Varax","Yssith",
    ],
    female: [
      "Aethon","Brith","Cashee","Driss","Ehput","Faess","Ghil","Heth",
      "Ihrith","Jheri","Kasthyr","Lint","Mereek","Nseth","Oss","Perra",
      "Quiss","Reth","Ssarak","Trissk","Uliss","Verak","Xissa","Zireth",
    ],
    surnames: [
      "Scalebright","Stoneclaw","Murkwater","Swampborn","Ironskin",
      "Coldblood","Marshwalker","Deeppool","Stonescale","Rivermaw",
      "Bogstrider","Fernpath","Mudclaw","Reedhide","Wetstone",
    ],
  },

  tiefling: {
    male: [
      "Akmenos","Amnon","Barakas","Damakos","Ekemon","Iados","Kairon","Leucis",
      "Melech","Mordai","Morthos","Pelaios","Skamos","Therai","Zyrvan","Calix",
    ],
    female: [
      "Akta","Anakis","Bryseis","Criella","Damaia","Ea","Kallista","Lerissa",
      "Makaria","Nemeia","Orianna","Phelaia","Rieta","Pyraxis","Xanathos","Zelvara",
    ],
    surnames: [
      "Duskshroud","Ashmantle","Emberveil","Nightthorn","Shadowborn","Ashveil",
      "Cindervale","Darkmantle","Emberscar","Flameborn","Grimveil","Hellshorn",
    ],
  },
};

// ── Helpers ───────────────────────────────────────────────────────

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function rollRace(): Race {
  const r = Math.random();
  if (r < 0.82) return "human";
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

export function pickFirstName(race: Race, gender: Gender): string {
  return pick(NAMES[race][gender]);
}

export function pickLastName(race: Race): string {
  return pick(NAMES[race].surnames);
}

// ── NPC gender / race inference ───────────────────────────────────
// Hardcoded overrides for known NPCs; others fall back to heuristics

const KNOWN_NPC_GENDERS: Record<string, Gender> = {
  Grizzelda: "female",
  Merrygold: "female",
  Pinchwit:  "female",
};

const KNOWN_NPC_RACES: Record<string, Race> = {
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

export function canWork(citizen: { status: string; age: number; role: string; race: string; away?: number; draft?: number }): boolean {
  return (
    citizen.role === "citizen" &&
    citizen.status === "healthy" &&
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
