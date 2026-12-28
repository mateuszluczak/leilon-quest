"use client";

import { useState, useSyncExternalStore } from "react";
import { LanguagePicker, useTranslation } from "@/lib/i18n";
import { preferences, keys, type Channel } from "@/lib/audio-start";
import { useIsMobile } from "@/lib/useMediaQuery";
import GazettePush from "./GazettePush";
import CivicModal from "./CivicModal";
import "./settings.css";

function subscribe(update: () => void) {
  window.addEventListener("leilon-map-settings", update);
  window.addEventListener("storage", update);
  return () => {
    window.removeEventListener("leilon-map-settings", update);
    window.removeEventListener("storage", update);
  };
}
function readGraphics(): "High" | "Medium" | "Low" {
  const saved = localStorage.getItem("leilon_graphics");
  return saved === "Medium" || saved === "Low" ? saved : "High";
}
export function useMapSettings() {
  const graphics = useSyncExternalStore(subscribe, readGraphics, () => "High" as const);
  const immersive = useSyncExternalStore(subscribe, () => localStorage.getItem("leilon_map_mode") !== "classic", () => true);
  const scroll = useSyncExternalStore(subscribe, () => localStorage.getItem("leilon_header") === "scroll", () => false);
  return {graphics, immersive, scroll};
}
function save(key:string, value:string) {
  localStorage.setItem(key, value);
  window.dispatchEvent(new Event("leilon-map-settings"));
}

export default function PlayerSettings({onClose, onLevels}: {
  onClose: () => void;
  onLevels?: (levels: ReturnType<typeof preferences>) => void;
}) {
  const tr = useTranslation();
  const isMobile = useIsMobile();
  const {immersive, graphics, scroll} = useMapSettings();
  const [current, setLevels] = useState(preferences);
  function setting(channel: Channel, label: string) {
    const { muted, volume } = current[channel];
    const value = muted ? 0 : volume;
    function change(next: number) {
      // Persist inherited levels before changing the previously shared controls.
      const updated = { ...current, [channel]: { muted: next === 0, volume: next || volume } };
      localStorage.setItem(keys.voices, updated.voices.muted ? "1" : "0");
      localStorage.setItem("leilon_voices_volume", String(updated.voices.volume));
      localStorage.setItem(keys.effects, updated.effects.muted ? "1" : "0");
      localStorage.setItem(keys.music, updated.music.muted ? "1" : "0");
      localStorage.setItem(`leilon_${channel}_volume`, String(updated[channel].volume));
      setLevels(updated);
      onLevels?.(updated);
    }
    return <div className="sound-level">
      <button type="button" role="switch" aria-label={tr(label)} aria-checked={!muted} onClick={() => change(muted ? volume : 0)}
        className="flex w-full items-center justify-between hover:text-[#8c6928]">
        {tr(label)}
        <span className={`flex h-5 w-9 items-center rounded-full p-0.5 ${muted ? "bg-stone-600" : "justify-end bg-[#b58a39]"}`}>
          <span className="size-4 rounded-full bg-[#211910]" />
        </span>
      </button>
      <div className="flex items-center gap-3">
        <input type="range" min={0} max={100} value={value} aria-label={tr(label)} aria-valuetext={`${value}%`}
          className="h-8 min-w-0 flex-1 cursor-pointer accent-[#886122]" onChange={event => change(event.currentTarget.valueAsNumber)} />
        <span className="w-10 text-right text-sm tabular-nums">{value}%</span>
      </div>
    </div>;
  }
  return (
    <CivicModal title={tr("Settings")} onClose={onClose} className="settings-dialog">
      <div className="settings-sections">
        <LanguagePicker />
        {onLevels && <GazettePush />}
        {!isMobile && <fieldset>
          <legend>{tr("Map mode")}</legend>
          <div className="flex rounded border border-[#c8a84b]/40 p-0.5">
            {["Classic", "Immersive"].map(mode => (
              <button type="button" key={mode} aria-pressed={immersive === (mode === "Immersive")}
                onClick={() => {
                  save("leilon_map_mode", mode.toLowerCase());
                }}
                className="flex-1 rounded-sm py-1 text-sm hover:bg-white/10 aria-pressed:bg-[#ead299] aria-pressed:text-[#24180e]">
                {tr(mode)}
              </button>
            ))}
          </div>
        </fieldset>}
        {!isMobile && <fieldset>
          <legend>{tr("Header style")}</legend>
          <div className="flex rounded border border-[#c8a84b]/40 p-0.5">
            {["Classic","Parchment"].map(mode => <button key={mode} type="button" className="rounded-sm text-sm"
              aria-pressed={scroll === (mode === "Parchment")} onClick={() => save("leilon_header", mode === "Classic" ? "classic" : "scroll")}>{tr(mode)}</button>)}
          </div>
        </fieldset>}
        {!isMobile && <fieldset>
          <legend>{tr("Graphics quality")}</legend>
          <div className="flex rounded border border-[#c8a84b]/40 p-0.5">
            {(["Low", "Medium", "High"] as const).map(level => (
              <button type="button" key={level} aria-pressed={graphics === level}
                onClick={() => {
                  save("leilon_graphics", level);
                }}
                className="flex-1 rounded-sm py-1 text-sm hover:bg-white/10 aria-pressed:bg-[#ead299] aria-pressed:text-[#24180e]">
                {tr(level)}
              </button>
            ))}
          </div>
        </fieldset>}
        <fieldset>
          <legend>{tr("Sound")}</legend>
          {setting("music", "Music")}
          {setting("effects", "City sounds")}
          {setting("voices", "Character voices")}
        </fieldset>
      </div>
    </CivicModal>
  );
}
