"use client";

import { useEffect, useState } from "react";
import type { BuildingWithNpcs } from "@/lib/types";

const NIGHT_MODE_KEY = "leilon_night_mode";

const field = "rounded border border-stone-700/60 bg-stone-800/60 px-3 py-2 text-sm text-stone-100 placeholder-stone-600 focus:border-amber-600/60 focus:outline-none";

interface SettingsManagerProps {
  buildings: BuildingWithNpcs[];
}

interface Settings {
  playerPassword:     string | null;
  hiddenBuildings:    string[];
  concealedBuildings: string[];
  stormActive:        boolean;
  stormMessage:       string;
}

export default function SettingsManager({ buildings }: SettingsManagerProps) {
  const [settings, setSettings]   = useState<Settings | null>(null);
  const [loading, setLoading]     = useState(true);
  const [saving, setSaving]       = useState<string | null>(null); // which section is saving
  const [message, setMessage]     = useState<{ ok: boolean; text: string } | null>(null);
  const [password, setPassword]   = useState("");
  const [revealed, setRevealed]   = useState(false);
  const [nightMode, setNightMode] = useState(false);

  useEffect(() => {
    setNightMode(localStorage.getItem(NIGHT_MODE_KEY) === "1");
  }, []);

  function toggleNightMode() {
    const next = !nightMode;
    setNightMode(next);
    if (next) {
      localStorage.setItem(NIGHT_MODE_KEY, "1");
    } else {
      localStorage.removeItem(NIGHT_MODE_KEY);
    }
    window.dispatchEvent(new StorageEvent("storage", { key: NIGHT_MODE_KEY, newValue: next ? "1" : null }));
  }

  const [stormMessageDraft, setStormMessageDraft] = useState("");

  useEffect(() => {
    fetch("/api/admin/settings")
      .then((r) => r.json())
      .then((d: Settings) => {
        setSettings(d);
        setStormMessageDraft(d.stormMessage ?? "");
        setLoading(false);
      });
  }, []);

  function showMessage(ok: boolean, text: string) {
    setMessage({ ok, text });
    setTimeout(() => setMessage(null), 3000);
  }

  async function patch(section: string, body: Partial<Settings>) {
    setSaving(section);
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (res.ok) {
      setSettings((prev) => prev ? { ...prev, ...body } : prev);
      showMessage(true, "Saved.");
    } else {
      showMessage(false, "Failed to save.");
    }
    setSaving(null);
  }

  async function savePassword(e: React.FormEvent) {
    e.preventDefault();
    await patch("password", { playerPassword: password.trim() || null } as Partial<Settings>);
    if (password.trim()) {
      setSettings((prev) => prev ? { ...prev, playerPassword: password.trim() } : prev);
    } else {
      setSettings((prev) => prev ? { ...prev, playerPassword: null } : prev);
    }
    setPassword("");
  }

  function toggleHidden(id: string) {
    if (!settings) return;
    const next = settings.hiddenBuildings.includes(id)
      ? settings.hiddenBuildings.filter((x) => x !== id)
      : [...settings.hiddenBuildings, id];
    setSettings({ ...settings, hiddenBuildings: next });
    patch("map", { hiddenBuildings: next });
  }

  function toggleConcealed(id: string) {
    if (!settings) return;
    const next = settings.concealedBuildings.includes(id)
      ? settings.concealedBuildings.filter((x) => x !== id)
      : [...settings.concealedBuildings, id];
    setSettings({ ...settings, concealedBuildings: next });
    patch("map", { concealedBuildings: next });
  }

  function toggleStorm() {
    if (!settings) return;
    const next = !settings.stormActive;
    setSettings({ ...settings, stormActive: next });
    patch("storm", { stormActive: next });
  }

  async function saveStormMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!settings) return;
    setSettings({ ...settings, stormMessage: stormMessageDraft });
    await patch("storm", { stormMessage: stormMessageDraft });
  }

  const Toggle = ({ on, onClick }: { on: boolean; onClick: () => void }) => (
    <button
      type="button"
      onClick={onClick}
      className={`relative inline-flex h-5 w-9 flex-shrink-0 cursor-pointer rounded-full border-2 transition-colors duration-200 ${
        on ? "border-amber-600 bg-amber-600" : "border-stone-600 bg-stone-700"
      }`}
    >
      <span className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform duration-200 mt-px ${on ? "translate-x-4" : "translate-x-0.5"}`} />
    </button>
  );

  return (
    <div className="space-y-6 max-w-2xl">
      {message && (
        <p className={`text-xs font-semibold ${message.ok ? "text-green-400" : "text-red-400"}`}>
          {message.text}
        </p>
      )}

      {/* Night Mode */}
      <div className="rounded-xl border border-stone-700/50 bg-stone-900/50 p-5">
        <h3 className="mb-1 text-xs font-bold uppercase tracking-widest text-stone-500">Night Mode</h3>
        <p className="mb-4 text-xs text-stone-500">
          Drapes a dark blue veil over the city map to simulate nighttime.
        </p>
        <button
          type="button"
          onClick={toggleNightMode}
          className={`flex items-center gap-3 rounded-lg border px-4 py-2.5 text-sm font-semibold transition ${
            nightMode
              ? "border-blue-700/60 bg-blue-950/60 text-blue-300 hover:bg-blue-950/80"
              : "border-stone-700 bg-stone-800/60 text-stone-400 hover:border-stone-500 hover:text-stone-200"
          }`}
        >
          <span className="text-lg leading-none">{nightMode ? "🌙" : "☀️"}</span>
          {nightMode ? "Night — click to restore day" : "Day — click to enable night"}
        </button>
      </div>

      {/* Storm Event */}
      {!loading && settings && (
        <div className="rounded-xl border border-stone-700/50 bg-stone-900/50 p-5 space-y-4">
          <div>
            <h3 className="mb-1 text-xs font-bold uppercase tracking-widest text-stone-500">Storm Event</h3>
            <p className="text-xs text-stone-500">
              When active, a storm indicator appears on the player map and morale is penalised −20.
            </p>
          </div>

          {/* Toggle */}
          <div className="flex items-center gap-3">
            <Toggle on={settings.stormActive} onClick={toggleStorm} />
            <span className={`text-sm font-semibold ${settings.stormActive ? "text-sky-300" : "text-stone-500"}`}>
              {settings.stormActive ? "Storm active" : "No storm"}
            </span>
            {settings.stormActive && (
              <span className="text-xs text-red-400/80 italic">−20 morale</span>
            )}
          </div>

          {/* Player message */}
          <form onSubmit={saveStormMessage} className="space-y-2">
            <label className="block text-[10px] font-semibold uppercase tracking-widest text-stone-500">
              Player message (shown when they click the storm icon)
            </label>
            <textarea
              value={stormMessageDraft}
              onChange={(e) => setStormMessageDraft(e.target.value)}
              placeholder="e.g. A fierce storm has swept in from the sea. Ships cannot leave harbour. Morale suffers."
              rows={3}
              className={`w-full resize-none ${field}`}
            />
            <button
              type="submit"
              disabled={saving === "storm" || stormMessageDraft === settings.stormMessage}
              className="rounded-lg bg-amber-700 px-4 py-2 text-sm font-semibold text-amber-100 transition hover:bg-amber-600 disabled:opacity-40"
            >
              {saving === "storm" ? "Saving…" : "Save Message"}
            </button>
          </form>
        </div>
      )}

      {/* Building Visibility */}
      {!loading && settings && (
        <div className="rounded-xl border border-stone-700/50 bg-stone-900/50 p-5">
          <h3 className="mb-1 text-xs font-bold uppercase tracking-widest text-stone-500">Building Visibility</h3>
          <p className="mb-4 text-xs text-stone-500">
            Control which buildings appear on the player map and whether their name and level are revealed.
          </p>

          <div className="space-y-1">
            {/* Header row */}
            <div className="grid grid-cols-[1fr_auto_auto] gap-x-6 px-2 pb-1">
              <span className="text-[10px] font-bold uppercase tracking-widest text-stone-600">Building</span>
              <span className="text-[10px] font-bold uppercase tracking-widest text-stone-600 w-16 text-center">Visible</span>
              <span className="text-[10px] font-bold uppercase tracking-widest text-stone-600 w-16 text-center">Concealed</span>
            </div>

            {buildings.map((b) => {
              const isHidden    = settings.hiddenBuildings.includes(b.id);
              const isConcealed = settings.concealedBuildings.includes(b.id);
              return (
                <div
                  key={b.id}
                  className="grid grid-cols-[1fr_auto_auto] items-center gap-x-6 rounded-lg px-2 py-2 hover:bg-stone-800/40"
                >
                  <div>
                    <p className="text-sm font-medium text-stone-200">{b.name}</p>
                    {isConcealed && !isHidden && (
                      <p className="text-[10px] text-amber-500/70 italic">Players see "??? · Level ?"</p>
                    )}
                    {isHidden && (
                      <p className="text-[10px] text-red-400/70 italic">Hidden from map</p>
                    )}
                  </div>
                  <div className="flex w-16 justify-center">
                    <Toggle on={!isHidden} onClick={() => toggleHidden(b.id)} />
                  </div>
                  <div className="flex w-16 justify-center">
                    <Toggle on={isConcealed} onClick={() => toggleConcealed(b.id)} />
                  </div>
                </div>
              );
            })}
          </div>

          {saving === "map" && <p className="mt-2 text-xs text-stone-500 italic">Saving…</p>}
        </div>
      )}


      {/* Player Password */}
      <div className="rounded-xl border border-stone-700/50 bg-stone-900/50 p-5">
        <h3 className="mb-1 text-xs font-bold uppercase tracking-widest text-stone-500">Player Access Password</h3>
        <p className="mb-4 text-xs text-stone-500">
          Share this password with your players. Leave blank to require no password.
        </p>

        {!loading && settings && (
          <div className="mb-4 rounded-lg border border-stone-700/40 bg-stone-800/40 px-4 py-3">
            <p className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-stone-500">Current password</p>
            {settings.playerPassword ? (
              <div className="flex items-center gap-2">
                <span className="font-mono text-sm text-amber-300">
                  {revealed ? settings.playerPassword : "•".repeat(settings.playerPassword.length)}
                </span>
                <button onClick={() => setRevealed((v) => !v)} className="text-[10px] text-stone-500 hover:text-stone-300 transition">
                  {revealed ? "hide" : "show"}
                </button>
              </div>
            ) : (
              <span className="text-sm italic text-stone-600">None set — map is publicly accessible</span>
            )}
          </div>
        )}

        <form onSubmit={savePassword} className="space-y-3">
          <div className="flex flex-col gap-1">
            <label className="text-[10px] font-semibold uppercase tracking-widest text-stone-500">New password</label>
            <input
              type="text"
              placeholder="e.g. leilon1492"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={`w-full ${field}`}
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={saving === "password"}
              className="rounded-lg bg-amber-700 px-4 py-2 text-sm font-semibold text-amber-100 transition hover:bg-amber-600 disabled:opacity-40"
            >
              {saving === "password" ? "Saving…" : "Save"}
            </button>
            {password && (
              <button type="button" onClick={() => setPassword("")} className="rounded-lg border border-stone-700 px-4 py-2 text-sm text-stone-400 transition hover:border-stone-500 hover:text-stone-200">
                Clear
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
