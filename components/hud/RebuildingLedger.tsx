import { GoldIcon, PopulationIcon, HousingIcon, MoraleIcon } from "./CityIcons";
import { Hammer, Shield, Check, Flag, LockKeyhole } from "lucide-react";
import { useTranslation } from "@/lib/i18n";
import { formatHarptosDate } from "@/lib/harptos";
import { goals } from "@/lib/rebuilding";
import type { EconomySnapshot } from "@/lib/economy";
import styles from "./RebuildingLedger.module.css";

const icons = { buildings: Hammer, population: PopulationIcon, gold: GoldIcon, morale: MoraleIcon, safety: Shield, housing: HousingIcon };
const stages = [
  ["Ruiny Leilon","Ruins of Leilon"], ["Osada pionierów","Pioneer settlement"],
  ["Odrodzona osada","Reborn settlement"], ["Rozwijające się miasteczko","Growing town"],
  ["Kwitnące miasto","Thriving city"], ["Perła Wybrzeża Mieczy","Jewel of the Sword Coast"],
];

// The database records the first in-game date for each milestone (0050 and 0051).
const badges = [
  ["settlers", ["Pierwsi osadnicy", "First settlers"], ["50 mieszkańców", "50 residents"]],
  ["treasury", ["Złote czasy", "Golden age"], ["1 000 złota w skarbcu", "1,000 gold in the treasury"]],
  ["supplies", ["Pełne spichlerze", "Full granaries"], ["500 żywności", "500 food"]],
  ["workshop", ["Na zapas", "Stockpiled"], ["500 materiałów", "500 materials"]],
  ["gates", ["Straż u bram", "Gatekeepers"], ["Palisada na poziomie II", "Level II palisade"]],
  ["town", ["Serce Wybrzeża", "Heart of the Coast"], ["100 mieszkańców", "100 residents"]],
  ["stone", ["Kamień węgielny", "Cornerstone"], ["Ukończ pierwszą budowę", "Complete the first construction project"]],
  ["sky", ["Ku niebu", "Skyward"], ["Odbuduj wieżę Talivara", "Restore Talivar’s Tower"]],
  ["masterpiece", ["Arcydzieło Grizzeldy", "Grizzelda’s masterpiece"], ["Rozbuduj budynek do poziomu III", "Upgrade a building to level III"]],
  ["masters", ["Mistrzowie fachu", "Masters of the trade"], ["Wyszkol pięciu mistrzów", "Train five masters"]],
  ["debt", ["To tylko przejściowe trudności", "Just a temporary setback"], ["Osiągnij 500 złota długu", "Accumulate 500 gold in debt"]],
  ["hazz", ["Hazz byłby dumny", "Hazz would be proud"], ["50 mieszkańców bez strażników", "50 residents with no guards"]],
] as const;

function Meter({value, label}: {value:number; label:string}) {
  return <div role="progressbar" aria-label={label} aria-valuenow={value} className={styles.track}>
    <div style={{width:value+"%"}}/>
  </div>;
}

export default function RebuildingLedger({data, achievements}: {
  data: EconomySnapshot["rebuilding"]; achievements: EconomySnapshot["achievements"];
}) {
  const pl = useTranslation().language === "pl";
  const lang = pl ? 0 : 1;
  const {percent, rows, total} = data;
  const fmt = new Intl.NumberFormat(pl ? "pl-PL" : "en-US", {maximumFractionDigits:1});
  const stage = Math.floor(percent / 20);
  const earned = badges.filter(([key]) => achievements[key]).length;
  return <section className={styles.ledger}>
    <header>
      <div className={styles.stage} aria-hidden style={{backgroundImage: `url(/achievements/stage-${stage}.webp)`}}/>
      <div>
        <small>{pl ? "Progres odbudowy · Etap" : "Rebuilding progress · Stage"} {stage + 1} / 6</small>
        <h2>{stages[stage][lang]}</h2>
      </div>
      <strong>{percent}%</strong>
    </header>
    <Meter value={percent} label={pl ? "Progres odbudowy" : "Rebuilding progress"}/>
    {stage < 5 && <div className={styles.next}><Flag size={13}/>
      {pl ? "Następny etap" : "Next stage"} · {stages[stage + 1][lang]} ({(stage+1)*20}%)
    </div>}
    <div className={styles.goals}>
      {rows.map(({key,current,required,ratio,target,weight}) => {
        const Icon = icons[key];
        const label = key === "buildings" ? (pl ? "Poziomy budynków" : "Building levels") + " · " + ["","I","II","III"][target]
          : goals[key][pl ? "pl" : "en"];
        const unit = key === "safety" || key === "housing" ? "%" : "";
        const progress = ratio === 1 ? 100 : Math.min(99,Math.floor(ratio * 100 + 1e-8));
        return <article key={key}>
          <div className={styles.label}><Icon size={16}/>{label}
            <b>{ratio === 1 && <Check size={14}/>}{progress}%</b>
          </div>
          <Meter value={progress} label={label}/>
          <div className={styles.values}>
            <span>{fmt.format(current)}{unit} / {fmt.format(required)}{unit}</span>
            <span>{pl ? "Udział" : "Weight"} {fmt.format(weight * 100 / total)}%</span>
          </div>
        </article>;
      })}
    </div>
    <div className={styles.heading}>
      <h3>{pl ? "Osiągnięcia Leilon" : "Leilon achievements"}</h3>
      <span>{earned} / {badges.length}</span>
    </div>
    <div className={styles.badges}>
      {badges.map(([key,name,description]) => (
        <article key={key} data-earned={!!achievements[key]}>
          <div aria-hidden className={styles.miniature} style={{backgroundImage: `url(/achievements/${key}.webp)`}}/>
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
