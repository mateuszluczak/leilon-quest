"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Volume2, VolumeX } from "lucide-react";

import CivicModal from "./CivicModal";

const MUTE_KEY = "leilon_music_muted";

interface MusicPlayerProps {
  mobile?: boolean;
  settingsOpen?: boolean;
  onClose?: () => void;
  children?: ReactNode;
  track: string | null;
}

export default function MusicPlayer({ track, mobile, settingsOpen, onClose, children }: MusicPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);

  // Start muted so the browser allows autoplay; the first user gesture below
  // unmutes automatically (unless the user previously chose mute).
  const [muted, setMuted] = useState(true);
  const [enabled, setEnabled] = useState(true);

  useEffect(() => {
    // Only an explicit prior mute survives; otherwise we start muted and the
    // first gesture flips it on, matching the "default to on" intent.
    const frame = requestAnimationFrame(() => setEnabled(localStorage.getItem(MUTE_KEY) !== "1"));
    return () => cancelAnimationFrame(frame);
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
    const next = enabled;
    setEnabled(!next);
    setMuted(next);
    localStorage.setItem(MUTE_KEY, next ? "1" : "0");
    if (!next) {
      audioRef.current?.play().catch(() => { /* ignore */ });
    }
  }

  if (!track && mobile) return null;

  return (
    <>
      {track && <audio
        ref={audioRef}
        src={`/api/music/${track}`}
        loop
        autoPlay
        muted={muted}
        preload="auto"
      />}
      {mobile ? (
      <button
        ref={buttonRef}
        type="button"
        onClick={toggle}
        onMouseDown={(e) => e.stopPropagation()}
        role="switch"
        aria-label="Music"
        aria-checked={enabled}
        title={enabled ? "Mute music" : "Unmute music"}
        className={mobile
          ? "fixed right-[68px] top-[calc(12px+env(safe-area-inset-top))] z-20 grid size-10 place-items-center rounded border border-stone-700/60 bg-stone-950/85 text-stone-300"
          : "flex w-full items-center justify-between hover:text-[#8c6928]"}
      >
        {mobile ? (enabled ? <Volume2 size={16} /> : <VolumeX size={16} />) : (
          <>
            Music
            <span className={`flex h-5 w-9 items-center rounded-full p-0.5 ${enabled ? "justify-end bg-[#ead299]" : "bg-stone-600"}`}>
              <span className="size-4 rounded-full bg-[#211910]" />
            </span>
          </>
        )}
      </button>
      ) : settingsOpen && onClose ? (
        <CivicModal title="Settings" subtitle="Make yourself at home in Leilon." register="City preferences" onClose={onClose} className="!max-w-lg">
          <div className="p-6 text-[#382715]">
      <button
        ref={buttonRef}
        type="button"
        onClick={toggle}
        onMouseDown={(e) => e.stopPropagation()}
        role="switch"
        aria-label="Music"
        aria-checked={enabled}
        title={enabled ? "Mute music" : "Unmute music"}
        className={mobile
          ? "fixed right-[68px] top-[calc(12px+env(safe-area-inset-top))] z-20 grid size-10 place-items-center rounded border border-stone-700/60 bg-stone-950/85 text-stone-300"
          : "flex w-full items-center justify-between hover:text-[#8c6928]"}
      >
        {mobile ? (enabled ? <Volume2 size={16} /> : <VolumeX size={16} />) : (
          <>
            Music
            <span className={`flex h-5 w-9 items-center rounded-full p-0.5 ${enabled ? "justify-end bg-[#ead299]" : "bg-stone-600"}`}>
              <span className="size-4 rounded-full bg-[#211910]" />
            </span>
          </>
        )}
      </button>
            <p className="mt-2 text-sm text-[#705639]">Play background music while you explore the city.</p>
            {children}
          </div>
        </CivicModal>
      ) : null}

    </>
  );
}
