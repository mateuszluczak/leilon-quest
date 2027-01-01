"use client";

import { useEffect, useRef, useState } from "react";
import PlayerSettings from "./PlayerSettings";
import { createMixer } from "../map/cityMixer";
import type { AudioScene } from "@/lib/city-audio";


import { preferences } from "@/lib/audio-start";

interface MusicPlayerProps {
  displayControls?: React.ReactNode;
  settingsOpen: boolean;
  onClose: () => void;
  track: string | null;
  scene: AudioScene;
  night: boolean;
}

export default function MusicPlayer({track, scene, night, settingsOpen, onClose, displayControls}: MusicPlayerProps) {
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
      const { music, effects, voices } = preferences();
      if ((music.muted || !track) && effects.muted && voices.muted) return;
      if (typeof AudioContext === "undefined") return;
      try {
        mixer.current = createMixer(scene);
        mixer.current.configure(music.muted ? null : track, night, !effects.muted, music.volume / 100, effects.volume / 100, voices.muted ? 0 : voices.volume / 100);
      } catch {
        mixer.current?.close();
        mixer.current = null;
      }
    }
    // Wait for the first preferences read, not a gesture. A browser may
    // suspend the context until touchend/click even after resume() resolves.
    if (levels) {
      const { music, effects, voices } = levels;
      if (mixer.current) mixer.current.configure(music.muted ? null : track, night, !effects.muted, music.volume / 100, effects.volume / 100, voices.muted ? 0 : voices.volume / 100);
      else start();
    }
    const events = ["pointerdown", "keydown", "touchend", "click", "input"];
    events.forEach(event => document.addEventListener(event, start));
    return () => events.forEach(event => document.removeEventListener(event, start));
  }, [levels, scene, track, night]);

  if (!settingsOpen || !levels) return null;
  return <PlayerSettings displayControls={displayControls} onClose={onClose} onLevels={setLevels} />;
}
