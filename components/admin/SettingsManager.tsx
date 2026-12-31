"use client";

import RebuildingSettings from "./RebuildingSettings";
import type { Goals } from "@/lib/rebuilding";
import { LanguagePicker, useTranslation } from "@/lib/i18n";

import { useCallback, useEffect, useRef, useState } from "react";
import { AUTOMATIC, musicUrl } from "@/lib/city-audio";
const field = "rounded border border-stone-700/60 bg-stone-800/60 px-3 py-2 text-sm text-stone-100 placeholder-stone-600 focus:border-amber-600/60 focus:outline-none";

interface Settings {
  rebuildingVisible: boolean;
  rebuildingGoals: Goals;
  playerPassword:     string | null;
  hiddenBuildings:    string[];
  concealedBuildings: string[];
  musicTrack:         string | null;
}

export default function SettingsManager() {
  const tr = useTranslation();
  const [settings, setSettings]   = useState<Settings | null>(null);
  const [loading, setLoading]     = useState(true);
  const [saving, setSaving]       = useState<string | null>(null); // which section is saving
  const [message, setMessage]     = useState<{ ok: boolean; text: string } | null>(null);
  const [password, setPassword]   = useState("");
  const [revealed, setRevealed]   = useState(false);

  useEffect(() => {
    fetch("/api/admin/settings")
      .then((r) => r.json())
      .then((d: Settings) => {
        setSettings(d);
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

  return (
    <div className="space-y-6 max-w-2xl">
      <LanguagePicker />
      {settings && <label className="flex items-center gap-3 text-sm text-amber-100">
        <input type="checkbox" checked={settings.rebuildingVisible} disabled={saving!==null}
          onChange={e=>void patch("visibilityGoals",{rebuildingVisible:e.target.checked})}/>
        {tr.language==="pl"?"Pokaż graczom Odbudowę i cele Dagulta Neverembera":"Show players Rebuilding and Dagult Neverember’s goals"}
      </label>}
      {settings && <RebuildingSettings initial={settings.rebuildingGoals} busy={saving !== null}
        save={rebuildingGoals => patch("rebuilding", {rebuildingGoals})} />}
      {message && (
        <p className={`text-xs font-semibold ${message.ok ? "text-green-400" : "text-red-400"}`}>
          {tr(message.text)}
        </p>
      )}

      {/* Background Music */}
      {!loading && settings && (
        <MusicSection
          currentTrack={settings.musicTrack}
          onSelect={(track) => { setSettings({ ...settings, musicTrack: track }); patch("music", { musicTrack: track }); }}
        />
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
