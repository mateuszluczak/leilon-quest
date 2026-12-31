import { useId } from "react";
import { BuildingsIcon, RuinsIcon, GuardsIcon, GoldIcon, PopulationIcon, MoraleIcon } from "./CityIcons";
import { Check, Flag, LockKeyhole } from "lucide-react";
import { useTranslation } from "@/lib/i18n";
import { formatHarptosDate } from "@/lib/harptos";
import { goals } from "@/lib/rebuilding";
import type { EconomySnapshot } from "@/lib/economy";
import styles from "./RebuildingLedger.module.css";

const icons = { buildings: BuildingsIcon, population: PopulationIcon, gold: GoldIcon, morale: MoraleIcon, guards: GuardsIcon, ruins: RuinsIcon };
const stages = [
  ["Ruiny Leilon","Ruins of Leilon"], ["Osada pionierów","Pioneer settlement"],
  ["Odrodzona osada","Reborn settlement"], ["Rozwijające się miasteczko","Growing town"],
  ["Kwitnące miasto","Thriving city"], ["Perła Wybrzeża Mieczy","Jewel of the Sword Coast"],
];

// The database records the first in-game date for each milestone.
const badges = [
  ["stone", ["Pierwsze koty za płoty", "The First Stone Is Laid"], ["Ukończ pierwszą budowę", "Complete the first construction project"]],
  ["settlers", ["Wieść się niesie", "Word Gets Around"], ["50 mieszkańców", "50 residents"]],
  ["sky", ["Mag znów ma widok", "A Wizard with a View"], ["Odbuduj wieżę Talivara", "Restore Talivar’s Tower"]],
  ["gates", ["Teraz można zapukać", "Now You Can Knock"], ["Mury miejskie na poziomie II", "Level II city walls"]],
  ["watch", ["Hasło, proszę", "Password, Please"], ["Obsadź obie bramy czterema strażnikami", "Post four guards at the gates"]],
  ["provisions", ["Ryby na stół, deski na mury", "Fish for the Table, Timber for the Walls"], ["Rozbuduj przystań rybacką i tartak co najmniej do poziomu II", "Upgrade both the fishery and the lumberyard to at least level II"]],
  ["supplies", ["Uczta do wiosny", "Feasting Until Spring"], ["500 żywności", "500 food"]],
  ["masterpiece", ["Wyżej już tylko dach", "As High as It Goes"], ["Rozbuduj budynek do poziomu III", "Upgrade a building to level III"]],
  ["workshop", ["Drewna po sam dach", "Stacked to the Rafters"], ["500 materiałów", "500 materials"]],
  ["reserves", ["Gotowi na wszystko", "Ready for Anything"], ["Zgromadź jednocześnie 250 złota, 250 żywności i 100 materiałów", "Hold 250 gold, 250 food and 100 materials at the same time"]],
  ["town", ["Tu już każdy kogoś zna", "Everyone Knows Someone"], ["100 mieszkańców", "100 residents"]],
  ["bunks", ["Miejsce na cały garnizon", "Room for a Garrison"], ["Rozbuduj koszary do poziomu III", "Upgrade the barracks to level III"]],
  ["walls", ["Przynieście dłuższą drabinę", "Bring a Longer Ladder"], ["Rozbuduj mury miejskie do poziomu III", "Upgrade the city walls to level III"]],
  ["treasury", ["Smok już pytał o adres", "A Dragon Asked for Directions"], ["1 000 złota w skarbcu", "1,000 gold in the treasury"]],
  ["masters", ["Uczniowie uczą uczniów", "The Students Become Teachers"], ["Wyszkol pięciu mistrzów", "Train five masters"]],
] as const;

// Derive opacity from the ink rather than blending a rectangular paper tile
// with its backdrop. The SVG filter runs inside the image on WebKit too.
function Illustration({art,stage=false}:{art:string;stage?:boolean}) {
  const filterId = "ledger-ink-"+useId().replace(/:/g,"");
  return <svg aria-hidden="true" className={stage?styles.stage:styles.miniature} viewBox="0 0 120 100">
    <defs>
      <filter id={filterId} colorInterpolationFilters="sRGB">
        <feColorMatrix type="matrix" values="1.12 0 0 0 -.03
          0 1.12 0 0 -.03
          0 0 1.12 0 -.03
          -1.1 -2.6 -.3 3.28 0"/>
      </filter>
    </defs>
    <image href={`/achievements/${art}.webp`} width="120" height="100" filter={`url(#${filterId})`}/>
  </svg>;
}

const badgeArt: Record<string,string> = {
  watch:"hazz", walls:"stage-4", reserves:"stage-3", bunks:"stage-2", provisions:"stage-5",
};

function Meter({value, label}: {value:number; label:string}) {
  return <div role="progressbar" aria-label={label} aria-valuenow={value} className={styles.track}>
    <div style={{width:value+"%"}}/>
  </div>;
}

export default function RebuildingLedger({data, achievements}: {
  data: NonNullable<EconomySnapshot["rebuilding"]>; achievements: EconomySnapshot["achievements"];
}) {
  const pl = useTranslation().language === "pl";
  const lang = pl ? 0 : 1;
  const {percent, rows} = data;
  const fmt = new Intl.NumberFormat(pl ? "pl-PL" : "en-US", {maximumFractionDigits:1});
  const stage = Math.floor(percent / 20);
  const earned = badges.filter(([key]) => achievements[key]).length;
  return <section className={styles.ledger}>
    <div className="economy-section-heading">
      <h3>{pl ? "Postęp odbudowy" : "Rebuilding progress"}</h3>
      <span>{pl ? "Etap" : "Stage"} {stage + 1} / 6</span>
    </div>
    <header>
      <Illustration stage art={`stage-${stage}`}/>
      <span>{stages[stage][lang]}</span>
      <strong>{percent}%</strong>
    </header>
    <Meter value={percent} label={pl ? "Progres odbudowy" : "Rebuilding progress"}/>
    {stage < 5 && <div className={styles.next}><Flag size={13}/>
      {pl ? "Następny etap" : "Next stage"} · {stages[stage + 1][lang]} ({(stage+1)*20}%)
    </div>}
    <div className="economy-section-heading">
      <h3>{pl ? "Cele Dagulta Neverembera" : "Dagult Neverember’s objectives"}</h3>
      <span>{rows.filter(row=>row.ratio===1).length} / {rows.length}</span>
    </div>
    <div className={styles.goals}>
      {rows.map(({key,current,required,ratio}) => {
        const Icon = icons[key];
        const label = goals[key][pl ? "pl" : "en"];
        const format = (n:number) => (key==="morale" && n>0 ? "+" : "") + fmt.format(n);
        const progress = ratio === 1 ? 100 : Math.min(99,Math.floor(ratio * 100 + 1e-8));
        return <article key={key}>
          <div className={styles.label}><Icon size={18} label={label}/>{label}
            <b>{ratio === 1 && <Check size={14}/>}{progress}%</b>
          </div>
          <Meter value={progress} label={label}/>
          <div className={styles.values}>
            <span>{key==="ruins" ? (pl?"Pozostałe ruiny":"Ruins remaining")+" · "+current : format(current)+" / "+format(required)}</span>
          </div>
        </article>;
      })}
    </div>
    <div className="economy-section-heading">
      <h3>{pl ? "Osiągnięcia Leilon" : "Leilon achievements"}</h3>
      <span>{earned} / {badges.length}</span>
    </div>
    <div className={styles.badges}>
      {badges.map(([key,name,description]) => (
        <article key={key} data-earned={!!achievements[key]}>
          <Illustration art={badgeArt[key] ?? key}/>
          <div>
            <strong>{name[lang]}</strong>
            <p>{description[lang]}</p>
            <small>{achievements[key] ? <><Check size={12}/>{formatHarptosDate(achievements[key])}</>
              : <><LockKeyhole size={11}/>{pl ? "Do zdobycia" : "Locked"}</>}</small>
          </div>
        </article>
      ))}
    </div>
  </section>;
}
