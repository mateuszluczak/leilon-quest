"use client";
import { useTranslation } from "@/lib/i18n";
import { PALISADE_PROJECT } from "@/lib/gates";

import { useCallback, useEffect, useRef, useState } from "react";
import { useCityUpdate } from "@/lib/sseClient";
import type { CitySnapshot } from "@/lib/types";
import { formatHarptosDate } from "@/lib/harptos";
import BuildingManager from "./BuildingManager";
import ResourceManager from "./ResourceManager";
import TimeManager from "./TimeManager";
import TownRecords from "./TownRecords";
import QuestManager from "./QuestManager";
import CitizensManager from "./CitizensManager";
import SettingsManager from "./SettingsManager";

function fmtN(n: number): string {
  const r = Math.round(n * 10) / 10;
  return r % 1 === 0 ? String(r) : r.toFixed(1);
}

type Tab = "buildings" | "resources" | "time" | "citizens" | "quests" | "records" | "settings";

const TABS: { id: Tab; label: string }[] = [
  { id: "buildings", label: "Buildings" },
  { id: "resources", label: "Resources" },
  { id: "time",      label: "Time" },
  { id: "citizens",  label: "Citizens" },
  { id: "quests",    label: "Quests" },
  { id: "records",   label: "Town Records" },
  { id: "settings",  label: "Settings" },
];

interface AdminViewProps {
  initial: CitySnapshot;
  sprites: string[];
}

export default function AdminView({ initial, sprites }: AdminViewProps) {
  const tr = useTranslation();
  const [snapshot, setSnapshot] = useState<CitySnapshot>(initial);
  const [activeTab, setActiveTab] = useState<Tab>("buildings");
  const [notification, setNotification] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const notifTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const notify = useCallback((type: "success" | "error", message: string) => {
    setNotification({ type, message });
    if (notifTimer.current) clearTimeout(notifTimer.current);
    notifTimer.current = setTimeout(() => setNotification(null), 4_000);
  }, []);

  const refresh = useCallback(async () => {
    const res = await fetch("/api/city");
    if (res.ok) setSnapshot(await res.json());
  }, []);


  useCityUpdate(refresh);

  /** Centralised admin action handler */
  const onAction = useCallback(
    async (url: string, body: object) => {
      setBusy(true);
      try {
        const isPost = url.includes("time") || url.includes("resources");
        const res = await fetch(url, {
          method: isPost ? "POST" : "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        const data = await res.json();
        if (!res.ok) {
          notify("error", data.error ?? "Something went wrong.");
        } else {
          notify("success", "Done.");
          await refresh();
        }
      } catch {
        notify("error", "Network error.");
      } finally {
        setBusy(false);
      }
    },
    [notify, refresh]
  );

  // Cleanup timer on unmount
  useEffect(() => () => { if (notifTimer.current) clearTimeout(notifTimer.current); }, []);

  return (
    <div className="flex h-screen flex-col bg-stone-950 text-stone-100 overflow-hidden">
      {/* Header */}
      <header className="flex shrink-0 items-center justify-between border-b border-stone-800 bg-stone-950 px-6 py-3">
        <div>
          <h1 className="text-lg font-bold text-amber-400">{tr("DM Panel — City of Leilon")}</h1>
          <p className="text-xs text-stone-500">
            {formatHarptosDate(snapshot.city.currentDate)} &nbsp;·&nbsp;
            {fmtN(snapshot.city.gold)}{tr("g  ")}{fmtN(snapshot.city.materials)}{tr("m  ")}{snapshot.city.population} {tr("pop")}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {busy && (
            <span className="text-xs text-stone-500 italic">{tr("Saving…")}</span>
          )}
          <button
            type="button"
            onClick={async () => {
              const next = !snapshot.city.locked;
              setBusy(true);
              try {
                const res = await fetch("/api/admin/settings", {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ locked: next }),
                });
                if (res.ok) {
                  await refresh();
                  notify("success", next ? "City locked." : "City unlocked.");
                } else {
                  notify("error", "Failed to update lock.");
                }
              } catch {
                notify("error", "Network error.");
              } finally {
                setBusy(false);
              }
            }}
            title={snapshot.city.locked ? tr("Unlock the city — players can edit again") : tr("Lock the city — freeze player allocations, stash, market")}
            className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              snapshot.city.locked
                ? "border-red-700/60 bg-red-950/60 text-red-300 hover:bg-red-950/80"
                : "border-stone-700 text-stone-400 hover:border-amber-600/60 hover:text-amber-400"
            }`}
          >
            {snapshot.city.locked ? tr("🔒 Locked") : tr("🔓 Unlocked")}
          </button>
          <a
            href="/"
            target="_blank"
            className="rounded-lg border border-stone-700 px-3 py-1.5 text-xs text-stone-400 transition hover:border-stone-500 hover:text-stone-200"
          >
            {tr("View Map ↗")}
          </a>
          <form action="/api/auth/logout" method="POST">
            <button
              type="submit"
              className="rounded-lg border border-stone-700 px-3 py-1.5 text-xs text-stone-400 transition hover:border-stone-500 hover:text-stone-200"
              onClick={async (e) => {
                e.preventDefault();
                await fetch("/api/auth/logout", { method: "POST" });
                window.location.href = "/admin/login";
              }}
            >
              {tr("Logout")}
            </button>
          </form>
        </div>
      </header>

      {/* Tabs */}
      <nav className="flex shrink-0 gap-1 border-b border-stone-800 bg-stone-950 px-6 pt-2">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-t-lg px-4 py-2 text-sm font-semibold transition ${
              activeTab === tab.id
                ? "border-b-2 border-amber-500 text-amber-400"
                : "text-stone-500 hover:text-stone-300"
            }`}
          >
            {tr(tab.label)}
          </button>
        ))}
      </nav>

      {/* Notification toast */}
      {notification && (
        <div
          className={`fixed right-4 top-4 z-50 rounded-xl border px-4 py-3 text-sm font-semibold shadow-xl ${
            notification.type === "success"
              ? "border-green-700/50 bg-green-950/90 text-green-400"
              : "border-red-700/50 bg-red-950/90 text-red-400"
          }`}
        >
          {tr(notification.message)}
        </div>
      )}

      {/* Tab content */}
      <div className="flex-1 overflow-y-auto p-6">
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
          <ResourceManager city={snapshot.city} moraleModifier={snapshot.moraleModifier} onAction={onAction} />
        )}
        {activeTab === "time" && (
          <TimeManager
            city={snapshot.city}
            buildings={snapshot.gates ? [...snapshot.buildings, snapshot.gates] : snapshot.buildings}
            hiddenBuildings={snapshot.mapSettings.hiddenBuildings}
            effectiveMorale={snapshot.dailyRates.effectiveMorale}
            stormActive={snapshot.mapSettings.stormActive}
            housing={snapshot.housing}
            onAction={onAction}
          />
        )}
        {activeTab === "citizens" && (
          <CitizensManager
            buildings={snapshot.gates ? [...snapshot.buildings, snapshot.gates] : snapshot.buildings}
            cityDate={snapshot.city.currentDate}
            onAction={onAction}
          />
        )}
{activeTab === "quests" && <QuestManager cityDate={snapshot.city.currentDate} />}
        {activeTab === "records" && <TownRecords cityDate={snapshot.city.currentDate} />}
        {activeTab === "settings" && <SettingsManager buildings={snapshot.buildings.filter(b => b.id !== PALISADE_PROJECT)} />}
      </div>
    </div>
  );
}
