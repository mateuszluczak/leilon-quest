"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { LanguagePicker, useTranslation } from "@/lib/i18n";
import { createMixer } from "../map/cityMixer";
import type { AudioScene } from "@/lib/city-audio";
import CivicModal from "./CivicModal";
import "./settings.css";

const LEGACY_MUTE = "leilon_music_muted";
const quietBuild = process.env.NEXT_PUBLIC_DISABLE_MUSIC === "true";
const keys = {
  music: quietBuild ? "leilon_local_music_muted" : LEGACY_MUTE,
  effects: "leilon_effects_muted",
};
type Channel = keyof typeof keys;
function read(channel: Channel) {
  const legacy = channel === "effects" ? localStorage.getItem(LEGACY_MUTE) : quietBuild ? "1" : "0";
  const muted = (localStorage.getItem(keys[channel]) ?? legacy) === "1";
  const level = Number(localStorage.getItem(`leilon_${channel}_volume`));
  return { muted, volume: level > 0 && level <= 100 ? level : 100 };
}
function preferences() { return { music: read("music"), effects: read("effects") }; }

interface MusicPlayerProps {
  settingsOpen: boolean;
  onClose: () => void;
  children?: ReactNode;
  track: string | null;
  scene: AudioScene;
  night: boolean;
}

export default function MusicPlayer({track, scene, night, settingsOpen, onClose, children}: MusicPlayerProps) {
  const tr = useTranslation();
  const mixer = useRef<ReturnType<typeof createMixer> | null>(null);
  const [levels, setLevels] = useState<ReturnType<typeof preferences> | null>(null);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setLevels(preferences()));
    return () => {
      cancelAnimationFrame(frame);
      mixer.current?.close();
      mixer.current = null;
    };
  }, []);
  useEffect(() => {
    function start() {
      if (mixer.current) return mixer.current.resume();
      const { music, effects } = preferences();
      if ((music.muted || !track) && effects.muted) return;
      if (typeof AudioContext !== "undefined") {
        mixer.current = createMixer(scene);
        mixer.current.configure(music.muted ? null : track, night, !effects.muted, music.volume / 100, effects.volume / 100);
      }
    }
    const events = ["pointerdown", "keydown", "click", "input"];
    events.forEach(event => document.addEventListener(event, start));
    return () => events.forEach(event => document.removeEventListener(event, start));
  }, [scene, track, night]);
  useEffect(() => {
    if (!levels) return;
    const { music, effects } = levels;
    mixer.current?.configure(music.muted ? null : track, night, !effects.muted, music.volume / 100, effects.volume / 100);
  }, [levels, track, night]);

  if (!settingsOpen || !levels) return null;
  const current = levels;
  function setting(channel: Channel, label: string) {
    const { muted, volume } = current[channel];
    const value = muted ? 0 : volume;
    function change(next: number) {
      // Save both mute flags before changing the old shared music flag.
      const updated = { ...current, [channel]: { muted: next === 0, volume: next || volume } };
      localStorage.setItem(keys.effects, updated.effects.muted ? "1" : "0");
      localStorage.setItem(keys.music, updated.music.muted ? "1" : "0");
      localStorage.setItem(`leilon_${channel}_volume`, String(updated[channel].volume));
      setLevels(updated);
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
        {children}
        <fieldset>
          <legend>{tr("Sound")}</legend>
          {setting("music", "Music")}
          {setting("effects", "City sounds")}
        </fieldset>
      </div>
    </CivicModal>
  );
}
