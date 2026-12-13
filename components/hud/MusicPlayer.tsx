"use client";

import { useEffect, useRef, useState } from "react";
import { useIsMobile } from "@/lib/useMediaQuery";

const MUTE_KEY = "leilon_music_muted";

interface MusicPlayerProps {
  track: string | null;
}

export default function MusicPlayer({ track }: MusicPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const isMobile = useIsMobile();
  // Start muted so the browser allows autoplay; the first user gesture below
  // unmutes automatically (unless the user previously chose mute).
  const [muted, setMuted] = useState(true);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    // Only an explicit prior mute survives; otherwise we start muted and the
    // first gesture flips it on, matching the "default to on" intent.
    setHydrated(true);
  }, []);

  // Keep DOM <audio> in sync and (re)start playback when allowed.
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.muted = muted;
    el.volume = muted ? 0 : 1;
    if (!muted) {
      el.play().catch(() => { /* still blocked — user can re-tap the button */ });
    }
  }, [muted, track]);

  // First user gesture (anywhere except the music button) auto-unmutes, unless
  // the user has previously chosen to keep the audio muted.
  useEffect(() => {
    if (!track) return;

    const start = (e: Event) => {
      cleanup(); // any first interaction retires this listener
      // Tapping the music button itself is handled by its own onClick.
      if (buttonRef.current && e.target instanceof Node && buttonRef.current.contains(e.target)) return;
      if (localStorage.getItem(MUTE_KEY) === "1") return;
      setMuted(false);
      audioRef.current?.play().catch(() => { /* ignore */ });
    };
    const cleanup = () => {
      document.removeEventListener("pointerdown", start);
      document.removeEventListener("keydown", start);
      document.removeEventListener("touchstart", start);
    };
    document.addEventListener("pointerdown", start);
    document.addEventListener("keydown", start);
    document.addEventListener("touchstart", start);
    return cleanup;
  }, [track]);

  function toggle() {
    const next = !muted;
    setMuted(next);
    localStorage.setItem(MUTE_KEY, next ? "1" : "0");
    if (!next) {
      audioRef.current?.play().catch(() => { /* ignore */ });
    }
  }

  if (!track) return null;

  return (
    <>
      <audio
        ref={audioRef}
        src={`/api/music/${track}`}
        loop
        autoPlay
        muted={muted}
        preload="auto"
      />
      <button
        ref={buttonRef}
        type="button"
        onClick={toggle}
        onMouseDown={(e) => e.stopPropagation()}
        aria-label={muted ? "Unmute music" : "Mute music"}
        title={muted ? "Unmute music" : "Mute music"}
        className="fixed bottom-[5.5rem] left-4 z-20 flex size-8 items-center justify-center rounded border border-stone-700/60 bg-stone-950/85 text-stone-300 transition hover:bg-stone-800 hover:text-white"
        style={{ opacity: hydrated ? 1 : 0, ...(isMobile ? { top: "calc(12px + env(safe-area-inset-top))", right: 68, bottom: "auto", left: "auto", width: 40, height: 40 } : {}) }}
      >
        {muted ? (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M11 5 6 9H2v6h4l5 4z" />
            <line x1="23" y1="9" x2="17" y2="15" />
            <line x1="17" y1="9" x2="23" y2="15" />
          </svg>
        ) : (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M11 5 6 9H2v6h4l5 4z" />
            <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
            <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
          </svg>
        )}
      </button>
    </>
  );
}
