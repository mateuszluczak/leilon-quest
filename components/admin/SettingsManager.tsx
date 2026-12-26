"use client";

import { LanguagePicker, useTranslation } from "@/lib/i18n";

import { useCallback, useEffect, useRef, useState } from "react";
import { CloudLightning, CloudRain, Snowflake, Sun } from "lucide-react";
import { AUTOMATIC, musicUrl } from "@/lib/city-audio";
import { WEATHER, type Weather } from "@/lib/weather";
import type { BuildingWithNpcs } from "@/lib/types";

const field = "rounded border border-stone-700/60 bg-stone-800/60 px-3 py-2 text-sm text-stone-100 placeholder-stone-600 focus:border-amber-600/60 focus:outline-none";

interface SettingsManagerProps {
  buildings: BuildingWithNpcs[];
}

const weatherIcons = { clear: Sun, rain: CloudRain, snow: Snowflake, storm: CloudLightning };

interface Settings {
  weather: Weather;
  playerPassword:     string | null;
  hiddenBuildings:    string[];
  concealedBuildings: string[];
  stormActive:        boolean;
  stormMessage:       string;
  musicTrack:         string | null;
  showWalkers: boolean;
  nightMode:          boolean;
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

export default function SettingsManager({ buildings }: SettingsManagerProps) {
  const tr = useTranslation();
  const [settings, setSettings]   = useState<Settings | null>(null);
  const [loading, setLoading]     = useState(true);
  const [saving, setSaving]       = useState<string | null>(null); // which section is saving
  const [message, setMessage]     = useState<{ ok: boolean; text: string } | null>(null);
  const [password, setPassword]   = useState("");
  const [revealed, setRevealed]   = useState(false);

  function toggleNightMode() {
    if (!settings) return;
    const next = !settings.nightMode;
    setSettings({ ...settings, nightMode: next });
    patch("nightMode", { nightMode: next });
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
    }).catch(() => null);
    if (res?.ok) {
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

  return (
    <div className="space-y-6 max-w-2xl">
      <LanguagePicker />
      {message && (
        <p className={`text-xs font-semibold ${message.ok ? "text-green-400" : "text-red-400"}`}>
          {tr(message.text)}
        </p>
      )}

      {!loading && settings && (
        <section className="rounded-xl border border-stone-700/50 bg-stone-900/50 p-5">
          <h3 className="mb-1 text-xs font-bold uppercase tracking-widest text-stone-500">{tr("Map weather")}</h3>
          <p className="mb-4 text-xs text-stone-400">{tr("Visual only. Storm adds rain, dark skies and occasional lightning. Use Storm Event separately for the morale penalty.")}</p>
          <div role="group" aria-label={tr("Map weather")} className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {WEATHER.map(weather => {
              const Icon = weatherIcons[weather];
              return <button type="button" key={weather} aria-pressed={settings.weather === weather}
                disabled={saving !== null}
                onClick={() => void patch("weather", { weather })}
                className="flex items-center justify-center gap-2 rounded-lg border border-stone-700 bg-stone-800/60 px-3 py-3 text-sm font-semibold capitalize text-stone-300 hover:border-stone-500 aria-pressed:border-amber-600 aria-pressed:bg-amber-950/50 aria-pressed:text-amber-200 disabled:opacity-60">
                <Icon size={17} aria-hidden />{tr(weather)}
              </button>;
            })}
          </div>
        </section>
      )}

      {/* Night Mode */}
      {!loading && settings && (
        <div className="rounded-xl border border-stone-700/50 bg-stone-900/50 p-5">
          <h3 className="mb-1 text-xs font-bold uppercase tracking-widest text-stone-500">{tr("Night Mode")}</h3>
          <p className="mb-4 text-xs text-stone-500">
            {tr("Darkens the city and lights up windows, hearths and campfires.")}
          </p>
          <button
            type="button"
            onClick={toggleNightMode}
            className={`flex items-center gap-3 rounded-lg border px-4 py-2.5 text-sm font-semibold transition ${
              settings.nightMode
                ? "border-blue-700/60 bg-blue-950/60 text-blue-300 hover:bg-blue-950/80"
                : "border-stone-700 bg-stone-800/60 text-stone-400 hover:border-stone-500 hover:text-stone-200"
            }`}
          >
            <span className="text-lg leading-none">{settings.nightMode ? "🌙" : "☀️"}</span>
            {settings.nightMode ? tr("Night — click to restore day") : tr("Day — click to enable night")}
          </button>
        </div>
      )}

      {!loading && settings && (
        <label className="flex items-center justify-between gap-4 rounded-xl border border-stone-700/50 bg-stone-900/50 p-5">
          <span className="text-sm font-semibold text-stone-200">{tr("Show citizens walking during the day")}</span>
          <input type="checkbox" role="switch" checked={settings.showWalkers} disabled={!!saving}
            onChange={e => void patch("showWalkers", { showWalkers: e.target.checked })}
            className="h-6 w-11 shrink-0 cursor-pointer appearance-none rounded-full bg-stone-700 p-1 transition before:block before:size-4 before:rounded-full before:bg-white before:transition-transform checked:bg-amber-700 checked:before:translate-x-5 disabled:opacity-60" />
        </label>
      )}

      {/* Background Music */}
      {!loading && settings && (
        <MusicSection
          currentTrack={settings.musicTrack}
          onSelect={(track) => { setSettings({ ...settings, musicTrack: track }); patch("music", { musicTrack: track }); }}
        />
      )}

      {/* Storm Event */}
      {!loading && settings && (
        <div className="rounded-xl border border-stone-700/50 bg-stone-900/50 p-5 space-y-4">
          <div>
            <h3 className="mb-1 text-xs font-bold uppercase tracking-widest text-stone-500">{tr("Storm Event")}</h3>
            <p className="text-xs text-stone-500">
              {tr("When active, a storm indicator appears on the player map and morale is penalised −20.")}
            </p>
          </div>

          {/* Toggle */}
          <div className="flex items-center gap-3">
            <Toggle on={settings.stormActive} onClick={toggleStorm} />
            <span className={`text-sm font-semibold ${settings.stormActive ? "text-sky-300" : "text-stone-500"}`}>
              {settings.stormActive ? tr("Storm active") : tr("No storm")}
            </span>
            {settings.stormActive && (
              <span className="text-xs text-red-400/80 italic">{tr("−20 morale")}</span>
            )}
          </div>

          {/* Player message */}
          <form onSubmit={saveStormMessage} className="space-y-2">
            <label className="block text-[10px] font-semibold uppercase tracking-widest text-stone-500">
              {tr("Player message (shown when they click the storm icon)")}
            </label>
            <textarea
              value={stormMessageDraft}
              onChange={(e) => setStormMessageDraft(e.target.value)}
              placeholder={tr("e.g. A fierce storm has swept in from the sea. Ships cannot leave harbour. Morale suffers.")}
              rows={3}
              className={`w-full resize-none ${field}`}
            />
            <button
              type="submit"
              disabled={saving === "storm" || stormMessageDraft === settings.stormMessage}
              className="rounded-lg bg-amber-700 px-4 py-2 text-sm font-semibold text-amber-100 transition hover:bg-amber-600 disabled:opacity-40"
            >
              {saving === "storm" ? tr("Saving…") : tr("Save Message")}
            </button>
          </form>
        </div>
      )}

      {/* Building Visibility */}
      {!loading && settings && (
        <div className="rounded-xl border border-stone-700/50 bg-stone-900/50 p-5">
          <h3 className="mb-1 text-xs font-bold uppercase tracking-widest text-stone-500">{tr("Building Visibility")}</h3>
          <p className="mb-4 text-xs text-stone-500">
            {tr("Control which buildings appear on the player map and whether their name and level are revealed.")}
          </p>

          <div className="space-y-1">
            {/* Header row */}
            <div className="grid grid-cols-[1fr_auto_auto] gap-x-6 px-2 pb-1">
              <span className="text-[10px] font-bold uppercase tracking-widest text-stone-600">{tr("Building")}</span>
              <span className="text-[10px] font-bold uppercase tracking-widest text-stone-600 w-16 text-center">{tr("Visible")}</span>
              <span className="text-[10px] font-bold uppercase tracking-widest text-stone-600 w-16 text-center">{tr("Concealed")}</span>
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
                    <p className="text-sm font-medium text-stone-200">{tr(b.name)}</p>
                    {isConcealed && !isHidden && (
                      <p className="text-[10px] text-amber-500/70 italic">{tr("Players see “??? · Level ?”")}</p>
                    )}
                    {isHidden && (
                      <p className="text-[10px] text-red-400/70 italic">{tr("Hidden from map")}</p>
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

          {saving === "map" && <p className="mt-2 text-xs text-stone-500 italic">{tr("Saving…")}</p>}
        </div>
      )}


      {/* Player Password */}
      <div className="rounded-xl border border-stone-700/50 bg-stone-900/50 p-5">
        <h3 className="mb-1 text-xs font-bold uppercase tracking-widest text-stone-500">{tr("Player Access Password")}</h3>
        <p className="mb-4 text-xs text-stone-500">
          {tr("Share this password with your players. Leave blank to require no password.")}
        </p>

        {!loading && settings && (
          <div className="mb-4 rounded-lg border border-stone-700/40 bg-stone-800/40 px-4 py-3">
            <p className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-stone-500">{tr("Current password")}</p>
            {settings.playerPassword ? (
              <div className="flex items-center gap-2">
                <span className="font-mono text-sm text-amber-300">
                  {revealed ? settings.playerPassword : tr("•".repeat(settings.playerPassword.length))}
                </span>
                <button onClick={() => setRevealed((v) => !v)} className="text-[10px] text-stone-500 hover:text-stone-300 transition">
                  {revealed ? tr("hide") : tr("show")}
                </button>
              </div>
            ) : (
              <span className="text-sm italic text-stone-600">{tr("None set — map is publicly accessible")}</span>
            )}
          </div>
        )}

        <form onSubmit={savePassword} className="space-y-3">
          <div className="flex flex-col gap-1">
            <label className="text-[10px] font-semibold uppercase tracking-widest text-stone-500">{tr("New password")}</label>
            <input
              type="text"
              placeholder={tr("e.g. leilon1492")}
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
              {saving === "password" ? tr("Saving…") : tr("Save")}
            </button>
            {password && (
              <button type="button" onClick={() => setPassword("")} className="rounded-lg border border-stone-700 px-4 py-2 text-sm text-stone-400 transition hover:border-stone-500 hover:text-stone-200">
                {tr("Clear")}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Music section ──────────────────────────────────────────────────

function MusicSection({
  currentTrack,
  onSelect,
}: {
  currentTrack: string | null;
  onSelect: (track: string | null) => void;
}) {
  const tr = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const [tracks, setTracks] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadTracks = useCallback(async () => {
    try {
      const r = await fetch("/api/admin/music");
      const d = (await r.json()) as { tracks: string[] };
      setTracks(d.tracks ?? []);
    } catch {
      // silent
    }
  }, []);

  useEffect(() => { loadTracks(); }, [loadTracks]);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/music", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Upload failed.");
        return;
      }
      await loadTracks();
      onSelect(data.filename);
    } catch {
      setError("Upload failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl border border-stone-700/50 bg-stone-900/50 p-5 space-y-4">
      <div>
        <h3 className="mb-1 text-xs font-bold uppercase tracking-widest text-stone-500">{tr("Background Music")}</h3>
        <p className="text-xs text-stone-500">
          {tr("Automatic plays a cheerful fantasy theme that grows quieter at night. City sounds are controlled separately. Supported: MP3, OGG, WAV, M4A, AAC, WebM (max 25 MB).")}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <select
          value={currentTrack ?? ""}
          onChange={(e) => onSelect(e.target.value || null)}
          className={field}
        >
          <option value="">{tr("— No music —")}</option>
          <option value={AUTOMATIC}>{tr("Automatic")}</option>
          {tracks.map((t) => (
            <option key={t} value={t}>{tr(t)}</option>
          ))}
        </select>
        <input
          ref={inputRef}
          type="file"
          accept="audio/mpeg,audio/mp3,audio/ogg,audio/wav,audio/x-wav,audio/webm,audio/mp4,audio/aac,.mp3,.ogg,.oga,.wav,.webm,.m4a,.aac"
          className="hidden"
          onChange={handleFile}
        />
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
          className="rounded-lg border border-stone-700 px-3 py-2 text-sm font-semibold text-stone-300 transition hover:border-amber-600/60 hover:text-amber-400 disabled:opacity-40"
        >
          {busy ? tr("Uploading…") : tr("Upload Track")}
        </button>
      </div>

      {error && <p className="text-xs text-red-400">{tr(error)}</p>}

      {currentTrack && (
        <div className="rounded-lg border border-stone-700/40 bg-stone-800/40 px-4 py-3">
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-stone-500">{tr("Preview")}</p>
          <audio src={musicUrl(currentTrack)} loop controls className="w-full" preload="none" />
        </div>
      )}
    </div>
  );
}
