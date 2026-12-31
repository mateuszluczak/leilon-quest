"use client";
import { useEffect, useRef, useState } from "react";
import { Coins, Hammer, Wheat, ScrollText, Sun, CloudRain, CloudLightning, Snowflake, CalendarDays, Leaf } from "lucide-react";
import CivicHeader from "@/components/hud/CivicHeader";
import styles from "./MorningReport.module.css";
import { useTranslation } from "@/lib/i18n";
import type { AudioScene } from "@/lib/city-audio";
import type { MorningNotice } from "@/lib/morning";
import { morningCalendar } from "@/lib/festivals";
import { forecast } from "@/lib/weather";
import { addDays, formatHarptosDate } from "@/lib/harptos";

export default function MorningReport({onNight,scene}: {scene:AudioScene;onNight: (night:boolean)=>void}) {
  const {language} = useTranslation();
  const pl = language === "pl";
  const [notice, setNotice] = useState<MorningNotice>();
  const [cycle,setCycle]=useState<{index:number;count:number;date:string}>();
  const skip=useRef<()=>void>(()=>{});
  useEffect(() => {
    let dawn = 0, reveal = 0;
    let pending: MorningNotice | undefined;
    function receive(message: Event) {
      const next = (message as CustomEvent<MorningNotice>).detail;
      if (next.output) {
        clearTimeout(dawn);
        clearTimeout(reveal);
        pending = undefined;
        setCycle(undefined);
        const animate = !document.hidden && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (!animate) scene.timeLapse?.(null);
        onNight(animate);
        if (animate) {
          pending = next;
          setNotice(undefined);
          const count=next.journal?.length || 1;
          const finish=()=>{
            clearTimeout(dawn);
            clearTimeout(reveal);
            scene.timeLapse?.(null);
            onNight(false);
            setCycle(undefined);
            setNotice(pending);
            pending=undefined;
          };
          skip.current=finish;
          function play(index:number) {
            const day=next.journal?.[index];
            if (day) setCycle({index,count,date:day.date});
            const dusk=count===1?2100:1100;
            scene.timeLapse?.(dusk/1000);
            onNight(true);
            dawn=window.setTimeout(()=>onNight(false),dusk);
            reveal=window.setTimeout(()=>{
              if(index+1<count && !document.hidden) play(index+1);
              else finish();
            },count===1?3250:2200);
          }
          play(0);
          return;
        }
      } else if (pending && pending.date === next.date) {
        pending = {...pending,...next};
        return;
      }
      setNotice(old => next.event && old?.date === next.date ? {...old,...next} : next);
    }
    window.addEventListener("leilon-morning", receive);
    return () => {
      clearTimeout(dawn);
      clearTimeout(reveal);
      scene.timeLapse?.(null);
      window.removeEventListener("leilon-morning", receive);
    };
  }, [onNight,scene]);
  if(cycle) return <div className={styles.cycle}>
    <span>{formatHarptosDate(cycle.date)} · {cycle.index+1}/{cycle.count}</span>
    <button onClick={()=>skip.current()}>{pl?"Pomiń animację":"Skip animation"}</button>
  </div>;
  if (!notice) return null;
  const {output, event, date, weather, journal} = notice;
  const {festival,newSeason}=morningCalendar(date, journal ? undefined : notice.previousDate);
  const tomorrow = forecast(addDays(date, 1));
  const conditions = {
    clear: [Sun, pl ? "Słonecznie" : "Sunny"],
    rain: [CloudRain, pl ? "Deszcz" : "Rain"],
    storm: [CloudLightning, pl ? "Burza" : "Storm"],
    snow: [Snowflake, pl ? "Śnieg" : "Snow"],
  } as const;
  const [WeatherIcon, today] = conditions[weather ?? "clear"];
  const fmt = (n:number, signed=false) => n.toLocaleString(pl?"pl-PL":"en-US", {
    maximumFractionDigits:1, signDisplay:signed?"exceptZero":"auto"
  });
  const labels = pl ? ["Złoto","Materiały","Żywność"] : ["Gold","Materials","Food"];
  const icons = [Coins, Hammer, Wheat];
  function losses(lost?: {materials:number;food:number}) {
    if (!lost) return null;
    return <p className="build-warning">{pl?"Straty z powodu braku miejsca w magazynie":"Warehouse overflow"} · {
      [lost.materials,lost.food].map((n,i)=>n>0 ? labels[i+1]+" −"+fmt(n) : "").filter(Boolean).join(" · ")
    }</p>;
  }
  return <aside data-parchment aria-live="polite" className={styles.report} data-period={journal?.length ? "" : undefined}>
    <CivicHeader title={output ? (pl?"Raport poranny":"Morning report") : (pl?"Wydarzenie":"City event")}
      subtitle={journal ? formatHarptosDate(journal[0].date)+" → "+formatHarptosDate(date) : formatHarptosDate(date)} closeLabel="Close" onClose={()=>setNotice(undefined)} />
    <div className={styles.content}>
      {output && <>
        {weather && <div className={styles.forecast}>
          <WeatherIcon size={22} aria-hidden />
          <span>{today}</span>
          <small>{pl ? "Jutro" : "Tomorrow"} · {tomorrow.snow
            ? (pl ? "śnieg" : "snow")
            : pl ? `${tomorrow.rain}% szans na deszcz` : `${tomorrow.rain}% chance of rain`}</small>
        </div>}
        {newSeason && <div className={styles.calendar}>
          <Leaf size={18} aria-hidden />
          <strong>{pl ? `Zaczyna się ${newSeason.pl.toLowerCase()}` : `${newSeason.en} begins`}</strong>
        </div>}
        {festival && <div className={styles.calendar}>
          <CalendarDays size={18} aria-hidden />
          <div><strong>{pl?"Dzisiejsze święto":"Today’s festival"} · {festival.name}</strong>
            <div>{festival[language]}</div>
          </div>
        </div>}
        {output.percent < 100 && <p>{pl?"Produkcja ograniczona do":"Production limited to"} {output.percent}%</p>}
        {journal && <h3 className={styles.heading}>{pl?"Bilans miasta":"City balance"} · {journal.length} {pl?"dni":"days"}</h3>}
        <table>
          <thead><tr><th>{pl?"Zasób":"Resource"}</th><th>{pl?"Produkcja":"Output"}</th><th>{pl?"Bilans":"Net"}</th></tr></thead>
          <tbody>{labels.map((label,i)=>{
            const Icon = icons[i];
            return <tr key={label}>
              <th scope="row"><span><Icon size={17} aria-hidden />{label}</span></th>
              <td>{fmt(output.gross[i])}</td>
              <td data-sign={Math.sign(output.net[i])}>{fmt(output.net[i],true)}</td>
            </tr>;
          })}</tbody>
        </table>
        {losses(output.lost)}
        {output.shortage>0 && <p>{pl?"Zabrakło żywności":"Food shortage"} · {fmt(output.shortage)}</p>}
        {output.debt>0 && <p>{pl?"Dług miasta":"City debt"} · {fmt(output.debt)}</p>}
      </>}
      {journal && <>
        <h3 className={styles.heading}>{pl?"Z kroniki Leilon":"From the annals of Leilon"}</h3>
        <ol className={styles.journal}>
          {journal.map(day=>{
            const calendar=morningCalendar(day.date);
            return <li key={day.date}>
              <strong>{formatHarptosDate(day.date)}</strong>
              {calendar.newSeason && <div>{pl?"Początek nowej pory roku":"New season"} · {calendar.newSeason[language]}</div>}
              {calendar.festival && <div>{calendar.festival[language]}</div>}
              {day.event ? <div>{day.event[language]}</div> : <em>{pl?"Dzień upłynął spokojnie.":"The day passed quietly."}</em>}
              {losses(day.output.lost)}
              <footer>{day.output.net.map((amount,i)=>{
                const Icon=icons[i];
                return <span key={i} title={labels[i]} data-sign={Math.sign(amount)}><Icon size={15}/>{fmt(amount,true)}</span>;
              })}{day.output.percent<100 && <span>{pl?"Produkcja":"Output"} {day.output.percent}%</span>}</footer>
            </li>;
          })}
        </ol>
      </>}
      {event && <div className={styles.event}><ScrollText size={18} aria-hidden/><span>{event.gameDate && <strong>{formatHarptosDate(event.gameDate)} · </strong>}{event[language]}</span></div>}
    </div>
  </aside>;
}
