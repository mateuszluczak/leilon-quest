import { forecast } from "@/lib/weather";
import { festivalCountdown, festivalsFrom, formatHarptosDate } from "@/lib/harptos";
import { useTranslation } from "@/lib/i18n";

import { festivalCustoms } from "@/lib/festivals";

// Campaign prompts are only used by the DM panel.
const festivals: Record<string,{after:string;pl:string;en:string}> = {
  Midwinter: {
    after:"Hammer",
    pl:"Wóz z mąką utknął przed bramą. Kupiec odda cały ładunek, jeśli rada obieca mu wyłączność na dostawy do wiosny. Kto zasiądzie z nim do stołu?",
    en:"A flour wagon is stuck outside the gate. The merchant offers the whole load for exclusive trading rights until spring. Who will sit down with him?",
  },
  Greengrass: {
    after:"Tarsakh",
    pl:"Na schodach świątyni Lathandera leżą świeże kwiaty. Rosną tylko na bagnach, a do drzwi prowadzą mokre ślady bosych stóp.",
    en:"Fresh flowers lie on the steps of Lathander’s temple. They grow only in the marsh, and wet bare footprints lead inside.",
  },
  Midsummer: {
    after:"Flamerule",
    pl:"W chwili zaręczyn nad karczmą rozlega się grzmot. Niebo jest bezchmurne. Karczmarz nerwowo zerka w stronę piwnicy.",
    en:"Thunder rolls over the tavern just as a couple announces their betrothal. The sky is clear. The innkeeper keeps glancing at the cellar.",
  },
  Shieldmeet: {
    after:"Midsummer",
    pl:"Podczas otwartego posiedzenia rady stary rybak pokazuje dokument z pieczęcią Leilon. Obiecano jego rodzinie ziemię, na której dziś stoi gildia.",
    en:"At the public council, an old fisher produces a deed bearing Leilon’s seal. His family was promised the land where the guild now stands.",
  },
  Highharvestide: {
    after:"Eleint",
    pl:"Dwie rodziny przynoszą na ucztę chleb z takim samym odciskiem pieczęci miejskiego spichlerza. Według ksiąg z magazynu nic nie wydano.",
    en:"Two families bring loaves stamped with the town granary seal. The ledger says no grain has been issued.",
  },
  "The Feast of the Moon": {
    after:"Uktar",
    pl:"Na cmentarzu dziecko opowiada o obronie Leilon z perspektywy poległego strażnika. Na koniec wskazuje miejsce, gdzie ukrył klucz.",
    en:"At the graveyard a child describes Leilon’s defence through the eyes of a fallen guard, then points to where he hid a key.",
  },
};

export default function Festivals({today}: {today:string}) {
  const {language} = useTranslation();
  const pl = language==="pl";
  const season = forecast(today);
  return <div className="divide-y divide-stone-700">
    <div className="mb-2 rounded-lg bg-amber-950/30 p-4">
      <strong className="text-amber-200">{season[language]} · {formatHarptosDate(today)}</strong>
      <p className="mt-1">{season.next[language]} · {formatHarptosDate(season.change)} · {festivalCountdown(season.days,pl)}</p>
    </div>
    {festivalsFrom(today).map(({name,date,days})=>{
      const festival=festivals[name];
      const custom=festivalCustoms[name][language];
      const hook=festival[language];
      return <article key={date} className="space-y-2 py-4 first:pt-0">
        <h3 className="flex flex-wrap justify-between gap-1 font-semibold text-amber-200">
          {name}<span>{festivalCountdown(days,pl)}</span>
        </h3>
        <p className="text-xs text-stone-400">{date.slice(0,4)} DR · {pl?"po":"after"} {name==="Shieldmeet"?"":"30 "}{festival.after}</p>
        <p>{custom}</p>
        <p className="border-l-2 border-amber-700 pl-3 text-stone-300"><strong>Leilon · </strong>{hook}</p>
      </article>;
    })}
  </div>;
}
