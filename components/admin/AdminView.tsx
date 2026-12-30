"use client";
import { GoldIcon, MaterialsIcon, FoodIcon, PopulationIcon } from "@/components/hud/CityIcons";
import { createPortal } from "react-dom";
import { useTranslation } from "@/lib/i18n";
import { Building2, Users, Coins, CalendarDays, Dices, ScrollText, BookOpen, Settings, CloudSun, Lock, LockOpen, LogOut, Map, Menu } from "lucide-react";
import Environment from "./Environment";
import styles from "./AdminView.module.css";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useCityUpdate } from "@/lib/sseClient";
import type { CitySnapshot } from "@/lib/types";
import { festivalCountdown, festivalsFrom, formatHarptosDate } from "@/lib/harptos";
import Festivals from "./Festivals";
import Editor from "./Editor";
import BuildingManager from "./BuildingManager";
import ResourceManager from "./ResourceManager";
import EventManager from "./EventManager";
import TimeManager from "./TimeManager";
import TownRecords from "./TownRecords";
import QuestManager from "./QuestManager";
import CitizensManager from "./CitizensManager";
import SettingsManager from "./SettingsManager";

type Tab = "buildings" | "resources" | "time" | "events" | "citizens" | "quests" | "records" | "environment" | "settings";

const icons = {buildings:Building2,resources:Coins,time:CalendarDays,events:Dices,citizens:Users,quests:ScrollText,records:BookOpen,environment:CloudSun,settings:Settings};
const TABS: { id: Tab; label: string }[] = [
  { id: "buildings", label: "Buildings" },
  { id: "resources", label: "Resources" },
  { id: "time",      label: "Time" },
  { id: "events", label: "Events" },
  { id: "citizens",  label: "Citizens" },
  { id: "quests",    label: "Quests" },
  { id: "records",   label: "Town Records" },
  { id: "environment", label: "Environment" },
  { id: "settings",  label: "Settings" },
];

function subscribeToTab(callback: () => void) {
  window.addEventListener("hashchange", callback);
  return () => window.removeEventListener("hashchange", callback);
}

function readTab(): Tab {
  return TABS.find(tab => tab.id === window.location.hash.slice(1))?.id ?? "buildings";
}

function navigateTo(tab: Tab) {
  window.location.hash = tab;
}

interface AdminViewProps {
  initial: CitySnapshot;
  sprites: string[];
}

export default function AdminView({ initial, sprites }: AdminViewProps) {
  const tr = useTranslation();
  const [snapshot, setSnapshot] = useState<CitySnapshot>(initial);
  const activeTab = useSyncExternalStore(subscribeToTab, readTab, () => "buildings");
  const currentButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    currentButton.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [activeTab]);
  const pl = tr.language === "pl";
  const numbers = new Intl.NumberFormat(pl ? "pl-PL" : "en-US", { maximumFractionDigits: 1 });
  const tabLabel = (label:string) => label==="Environment" && pl ? "Otoczenie" : tr(label);
  const {city} = snapshot;
  const [calendar,setCalendar] = useState(false);
  const festival = festivalsFrom(city.currentDate)[0];
  const [notification, setNotification] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const notifTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [feedback,setFeedback] = useState<Element|null>(null);
  const notify = useCallback((type: "success" | "error", message: string) => {
    setFeedback(document.querySelector("[data-editor]:modal [data-feedback]"));
    setNotification({ type, message });
    if (notifTimer.current) clearTimeout(notifTimer.current);
    notifTimer.current = setTimeout(() => setNotification(null), 4_000);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/city");
      if (!res.ok) return false;
      setSnapshot(await res.json());
      return true;
    } catch {
      return false;
    }
  }, []);


  useCityUpdate(refresh);

  /** Centralised admin action handler */
  const onAction = useCallback(
    async (url: string, body: object, onSuccess?: () => void) => {
      setBusy(true);
      try {
        const isPost = url.includes("time") || url.includes("resources");
        const res = await fetch(url, {
          method: isPost ? "POST" : "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => null);
          notify("error", data?.error ?? "Something went wrong.");
        } else {
          onSuccess?.();
          if (await refresh()) notify("success", "Done.");
          else notify("error", pl
            ? "Zapisano. Odśwież stronę, aby zobaczyć aktualne dane."
            : "Saved. Reload the page to see current data.");
        }
      } catch {
        notify("error", "Network error.");
      } finally {
        setBusy(false);
      }
    },
    [notify, refresh, pl]
  );

  // Cleanup timer on unmount
  useEffect(() => () => { if (notifTimer.current) clearTimeout(notifTimer.current); }, []);

  return (
    <div className={styles.panel}>
      <header className={styles.header}>
        <div className={styles.dates}>
        <button className={styles.date} onClick={()=>navigateTo("time")}>{formatHarptosDate(city.currentDate)}</button>
        <button className="border border-amber-800 bg-amber-950/30" onClick={()=>setCalendar(true)} aria-haspopup="dialog" aria-label={pl?"Święta Harptosa":"Harptos festivals"} title={pl?"Święta Harptosa":"Harptos festivals"}>
          <CalendarDays size={17}/>
          <span className="text-left">{pl?"Święta":"Festivals"}
            <small className="block text-stone-300">{festival.name} · {festivalCountdown(festival.days,pl)} ›</small>
          </span>
        </button>
        </div>
        {calendar && <Editor title={pl?"Święta Harptosa":"Harptos festivals"} close={()=>setCalendar(false)}>
          <Festivals today={city.currentDate}/>
        </Editor>}
        <div className={styles.metrics}>
          {([["Gold",city.gold,GoldIcon],["Materials",city.materials,MaterialsIcon],["Food",city.food,FoodIcon],["Population",city.population,PopulationIcon]] as const).map(([label,value,Icon])=>
            <button key={label} onClick={()=>navigateTo(label==="Population"?"citizens":"resources")} title={tr(label)} aria-label={tr(label)+" "+numbers.format(value)}>
              <Icon size={16}/><span>{tr(label)}</span>{numbers.format(value)}
            </button>)}
        </div>
        <div className={styles.actions}>
          <button disabled={busy} aria-pressed={!!city.locked} onClick={()=>onAction("/api/admin/settings",{locked:!city.locked})}
            aria-label={city.locked ? tr("Unlock the city — players can edit again") : tr("Lock the city — freeze player allocations, stash, market")}
            title={city.locked ? tr("Unlock the city — players can edit again") : tr("Lock the city — freeze player allocations, stash, market")}>
            {city.locked ? <Lock size={16}/> : <LockOpen size={16}/>}
            <span>{city.locked ? tr("Locked") : (pl ? "Odblokowane" : "Unlocked")}</span>
          </button>
          <a
            href="/"
            target="_blank"
            title={tr("View Map ↗")} aria-label={tr("View Map ↗")}
            className="rounded-lg border border-stone-700 px-3 py-1.5 text-xs text-stone-400 transition hover:border-stone-500 hover:text-stone-200"
          >
            <Map size={16}/><span>{tr("View Map ↗")}</span>
          </a>
          <form action="/api/auth/logout" method="POST">
            <button
              type="submit"
              title={tr("Logout")} aria-label={tr("Logout")}
              className="rounded-lg border border-stone-700 px-3 py-1.5 text-xs text-stone-400 transition hover:border-stone-500 hover:text-stone-200"
              onClick={async (e) => {
                e.preventDefault();
                await fetch("/api/auth/logout", { method: "POST" });
                window.location.href = "/admin/login";
              }}
            >
              <LogOut size={16}/><span>{tr("Logout")}</span>
            </button>
          </form>
        </div>
      </header>

      <nav className={styles.nav} aria-label={tr("DM Panel — City of Leilon")}>
        <strong>Leilon · DM</strong>
        <label className={styles.jump}>
          <Menu size={18}/>
          <select aria-label={pl ? "Wybierz sekcję" : "Choose section"} value={activeTab} onChange={e=>navigateTo(e.target.value as Tab)}>
            {TABS.map(({id,label})=><option key={id} value={id}>{tabLabel(label)}</option>)}
          </select>
        </label>
        <div className={styles.tabs}>
        {TABS.map(({id,label})=>{
          const Icon = icons[id];
          return <button key={id} ref={activeTab===id ? currentButton : null} onClick={()=>navigateTo(id)} aria-current={activeTab===id?"page":undefined}>
            <Icon size={17}/>{tabLabel(label)}
          </button>;
        })}
        </div>
      </nav>
      {busy && <div role="status" className="fixed bottom-4 right-4 z-50 rounded bg-stone-800 px-3 py-2">{tr("Saving…")}</div>}
      {/* Notification toast */}
      {notification && createPortal(
        <div
          role="status" className={`pointer-events-none fixed right-4 bottom-4 z-50 rounded-xl border px-4 py-3 text-sm font-semibold shadow-xl ${
            notification.type === "success"
              ? "border-green-700/50 bg-green-950/90 text-green-400"
              : "border-red-700/50 bg-red-950/90 text-red-400"
          }`}
        >
          {tr(notification.message)}
        </div>, feedback?.isConnected ? feedback : document.body
      )}

      {/* Tab content */}
      <main className={styles.content} key={activeTab}>
        <h1>{tabLabel(TABS.find(tab=>tab.id===activeTab)!.label)}</h1>
        {activeTab === "buildings" && (
          <BuildingManager
            sprites={sprites}
            gateGuards={snapshot.gates?.workers}
            buildings={snapshot.buildings}
            city={snapshot.city}
            onAction={onAction}
          />
        )}
        {activeTab === "resources" && (
          <ResourceManager city={snapshot.city} moraleModifier={snapshot.moraleModifier} onAction={onAction} busy={busy} />
        )}
        {activeTab === "events" && <EventManager key={snapshot.city.currentDate} />}
        {activeTab === "time" && (
          <TimeManager key={city.currentDate} busy={busy}
            city={snapshot.city}
            buildings={[...snapshot.buildings,...(snapshot.farms??[]),...(snapshot.gates?[snapshot.gates]:[])]}
            hiddenBuildings={snapshot.mapSettings.hiddenBuildings}
            effectiveMorale={snapshot.dailyRates.effectiveMorale}
            stormActive={snapshot.mapSettings.stormActive}
            housing={snapshot.housing}
            onAction={onAction}
          />
        )}
        {activeTab === "citizens" && (
          <CitizensManager
            buildings={[...snapshot.buildings,...(snapshot.farms??[]),...(snapshot.gates?[snapshot.gates]:[])]}
            cityDate={snapshot.city.currentDate}
            onAction={onAction}
          />
        )}
        {activeTab === "quests" && <QuestManager cityDate={snapshot.city.currentDate} />}
        {activeTab === "records" && <TownRecords cityDate={snapshot.city.currentDate} />}
        {activeTab === "environment" && <Environment city={city} busy={busy} save={body=>onAction("/api/admin/settings",body)} />}
        {activeTab === "settings" && <SettingsManager />}
      </main>
    </div>
  );
}
