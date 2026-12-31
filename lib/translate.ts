import catalog from "./pl.json";

export type Language = "en" | "pl";
const polish: Readonly<Record<string, string>> = catalog;
function lookup(text: string) {
  if (/^Farm P[\d-]+$/.test(text)) return text.replace("Farm ","Farma ");
  const key = text.trim();
  if (Object.hasOwn(polish, key)) return text.replace(key, () => polish[key]);
}

// Game rules and historical records use English messages. Only interpret known
// formats at the display boundary. Never change stored text or resource parsing.
const messages = Object.keys(polish)
  .filter(key => key.includes("{0}") && !key.includes("}{"))
  .map(key => ({ key, literals: key.split(/\{\d+\}/) }))
  .sort((a,b) => b.literals.join("").length - a.literals.join("").length);

function matchMessage(text: string, literals: string[]) {
  const last = literals.length - 1;
  if (!text.startsWith(literals[0]) || !text.endsWith(literals[last])) return;
  let start = literals[0].length;
  const args: string[] = [];
  for (let i = 1; i <= last; i++) {
    const end = i === last ? text.length - literals[i].length : text.indexOf(literals[i], start);
    if (end < start) return;
    args.push(text.slice(start, end));
    start = end + literals[i].length;
  }
  return args;
}

function format(template: string, args: unknown[]) {
  return template.replace(/\{(\d+)\}/g, (_, i) => String(args[Number(i)]));
}

function localizedMessage(text: string): string {
  const direct = lookup(text);
  if (direct !== undefined) return direct;
  if (/^[+−-]?\d+(?:\.\d+)?(?:\/day)?$/.test(text)) return text.replace(".", ",").replace("/day", "/dzień");
  if (!text.includes(" ")) return text;
  const count = /^(\d+) (worker|guard|helper|builder)s?$/.exec(text);
  if (count) return count[1] + " " + nouns[count[2] as keyof typeof nouns][form(+count[1])];
  for (const {key, literals} of messages) {
    const args = matchMessage(text, literals);
    if (!args) continue;
    return format(polish[key], args.map(arg => lookup(arg) ?? arg));
  }
  return text;
}

// Exact title matches keep historical links readable. Edited descriptions fall back to their source.
const quests: Record<string, string> = {
  "Transportation": "Transport",
  "Blacksmith Supply": "Zaopatrzenie kuźni",
  "Missing Patrol": "Zaginiony patrol",
  "Whose Land Is It?": "Czyja to ziemia?",
  "Hatching Festival": "Święto Wyklucia",
  "Torver's Anvil": "Kowadło Torvera",
  "Beer for the Tavern": "Piwo dla karczmy",
  "Holy Water for the Temple": "Woda święcona dla Świątyni Lathandera",
  "Unrevealed quest": "Nieodkryte zadanie",
  "The tavern barrels are bone dry. Bring barrels of good ale from a nearby settlement before the innkeeper can welcome any patrons.": "Beczki w karczmie są puste. Przywieźcie dobre piwo z pobliskiej osady, aby karczmarz mógł znów przyjmować gości.",
  "Torver Emberforge cannot reopen the smithy without a proper anvil. Acquire one and bring it to him before the forge can be restored.": "Torver Emberforge potrzebuje solidnego kowadła, by znów otworzyć kuźnię. Zdobądźcie je i dostarczcie kowalowi, aby mógł wznowić pracę.",
  "Merrygold Brightshine needs a vial of holy water to consecrate the temple altar and drive out the lingering dark presence within.": "Merrygold Brightshine potrzebuje fiolki wody święconej, aby poświęcić ołtarz i wypędzić mroczną siłę ze świątyni.",
  "Merrygold Brightshine needs 10 vials of holy water to consecrate the temple altar and drive out the lingering dark presence within.": "Merrygold Brightshine potrzebuje 10 fiolek wody święconej, aby poświęcić ołtarz i wypędzić mroczną siłę ze świątyni.",
};

const individuals: Record<string, [string, string]> = {
  Healthy: ["Zdrowy", "Zdrowa"], Injured: ["Ranny", "Ranna"], Exhausted: ["Wyczerpany", "Wyczerpana"],
  Deceased: ["Zmarły", "Zmarła"], Citizen: ["Mieszkaniec", "Mieszkanka"], Elder: ["Senior", "Seniorka"],
  Notable: ["Osobistość", "Osobistość"], Guard: ["Strażnik", "Strażniczka"], Builder: ["Budowniczy", "Budowniczyni"],
  Farmer: ["Rolnik", "Rolniczka"], Helper: ["Pomocnik", "Pomocnica"], Woodcutter: ["Drwal", "Drwalka"],
  Fisher: ["Rybak", "Rybaczka"], Crafter: ["Rzemieślnik", "Rzemieślniczka"], Shipwright: ["Szkutnik", "Szkutniczka"],
  Healer: ["Uzdrowiciel", "Uzdrowicielka"], Herbalist: ["Zielarz", "Zielarka"], Wizard: ["Mag", "Czarodziejka"],
  "Head of City Council": ["Przewodniczący rady miasta", "Przewodnicząca rady miasta"],
  Trained: ["Przyuczony", "Przyuczona"], Skilled: ["Wykwalifikowany", "Wykwalifikowana"],
  Specialist: ["Specjalista", "Specjalistka"], Master: ["Mistrz", "Mistrzyni"], Novice: ["Nowicjusz", "Nowicjuszka"],
};

const nouns = {
  day: ["dzień", "dni", "dni"], builder: ["budowniczy", "budowniczych", "budowniczych"],
  worker: ["pracownik", "pracowników", "pracowników"], guard: ["strażnik", "strażników", "strażników"],
  helper: ["pomocnik", "pomocników", "pomocników"], resident: ["mieszkaniec", "mieszkańców", "mieszkańców"],
  year: ["rok", "lata", "lat"], Death: ["zgon", "zgony", "zgonów"],
};
function form(n: number) {
  return n === 1 ? 0 : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 1 : 2;
}

function translator(language: Language) {
  function tr<T>(value: T): T {
    if (language === "en" && value === "Palisade") return "City Walls" as T;
    if (language === "en" && value === "Palisade Gates") return "City Gates" as T;
    if (language === "en" && value === "Temple") return "Temple of Lathander" as T;
    return language === "pl" && typeof value === "string" ? localizedMessage(value) as T : value;
  }
  return Object.assign(tr, {
    language,
    quest(value: string) {
      return language === "pl" && Object.hasOwn(quests, value) ? quests[value] : value;
    },
    questDescription(q: { description: string; descriptionPl?: string | null }) {
      if (language === "en") return q.description || q.descriptionPl || "";
      return q.descriptionPl || (Object.hasOwn(quests, q.description) ? quests[q.description] : q.description);
    },
    nav(value: string) {
      if (language === "pl" && value === "Citizens") return "Ludność";
      if (language === "pl" && value === "Economy") return "Zasoby";
      return tr(value);
    },
    race(value: string) {
      const label = tr(value);
      return label.charAt(0).toUpperCase() + label.slice(1);
    },
    resource(value: string) {
      return language === "pl" ? tr(value.charAt(0).toUpperCase() + value.slice(1)) : value;
    },
    individual(label: string, gender?: string | null) {
      return language === "pl" && Object.hasOwn(individuals, label) ? individuals[label][gender === "female" ? 1 : 0] : tr(label);
    },
    noun(n: number, noun: keyof typeof nouns) {
      return language === "pl" ? nouns[noun][form(n)] : noun + (n === 1 ? "" : "s");
    },
    age(n: number) {
      return n + " " + (language === "pl" ? nouns.year[form(n)] : "yrs");
    },
    record(type: string, text: string, translated?: string | null) {
      if (type === "time_advance") {
        const match = text.match(/^(?:Time advanced (\d+) days? to .+?|Morning report)(?: \(production(?: on [^:]+)?: (\d+)%\))?\. Net: (\S+) gold, (\S+) materials, (\S+) food\.$/i);
        if (match) {
          const [,days,production,...values] = match;
          const pl = language==="pl";
          const title = pl ? "Raport poranny" : "Morning report";
          const period = Number(days)>1 ? (pl ? ` · bilans za ${days} dni` : ` · ${days}-day balance`) : "";
          const limit = production ? ` · ${pl?"produkcja":"production"} ${production}%` : "";
          const labels = pl ? ["Złoto","Materiały","Żywność"] : ["Gold","Materials","Food"];
          return title+period+limit+" — "+values.map((n,i)=>labels[i]+" "+(pl?n.replace(".",","):n)).join(" · ");
        }
      }
      if (language === "en") return text;
      if (translated) return translated;
      if (type === "dm_note") return text;
      if(type==="upgrade" && /^Farm [P\d-]+ /.test(text))return text.replace(/^Farm /,"Farma ")
        .replace("construction begun toward Level 1.","· rozpoczęto budowę.").replace("construction complete — now Level 1.","· ukończono budowę.")
        .replace("Cost:", "Koszt:").replace(" gold,", " złota,").replace(" materials. Due:", " materiałów. Termin:");
      if (type === "upgrade" && /^Plot [P\d-]+ /.test(text)) {
        const label = text.replace(/^Plot ([P\d-]+) /, "Działka $1 · ");
        return label.replace("construction begun toward cleared land.", "rozpoczęto rozbiórkę.")
          .replace("construction complete — now cleared land.", "zakończono rozbiórkę.")
          .replace("construction cancelled. Resources lost.", "anulowano prace bez zwrotu zasobów.")
          .replace("construction begun toward Level ", "rozpoczęto budowę domu na poziomie ")
          .replace("construction complete — now Level ", "ukończono dom na poziomie ")
          .replace("Cost:", "Koszt:").replace(" gold,", " złota,").replace(" materials. Due:", " materiałów. Termin:");
      }
      const result = localizedMessage(text).replace(/(\d)\.(\d+)(?= (?:złota|materiałów|żywności)\b)/gu, "$1,$2");
      if (type === "quest") return result.replace(/„([^”]+)”/u, (match, title) =>
        Object.hasOwn(quests, title) ? "„" + quests[title] + "”" : match);
      if (type === "stash") return result.replace(/ od (Anonymous|Anonimowo)(?= — |\.$)/, " od anonimowego darczyńcy");
      if (type === "time_advance") return result.replace("(production on ", "(produkcja ");
      if (type === "resource" && text.startsWith("Resources adjusted: ")) {
        const [change, ...reason] = result.split(". Powód: ");
        return [change.replace(/ (gold|materials|food)\b/g, word => tr(word)), ...reason].join(". Powód: ");
      }
      return result;
    },
    description(npc: {description: string | null; descriptionPl?: string | null}) {
      return language === "pl" ? npc.descriptionPl || npc.description : npc.description || npc.descriptionPl;
    },
    format(key: string, ...args: unknown[]) {
      return format(tr(key), args);
    },
  });
}
export const translate = { en: translator("en"), pl: translator("pl") };
export type Translator = typeof translate.en;
