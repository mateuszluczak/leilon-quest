"use client";

import { useTranslation } from "@/lib/i18n";
import { Settings } from "lucide-react";
import PlayerSettings from "@/components/hud/PlayerSettings";
import CityLoader from "@/components/map/CityLoader";

import { useRef, useState } from "react";
import { unlockLoginAudio, discardLoginAudio } from "@/lib/audio-start";
import { coverCityEntrance } from "@/components/auth/cityEntrance";
import PasswordInput from "@/components/auth/PasswordInput";
import { useRouter } from "next/navigation";

const INK       = "#2a1f0e";
const INK_MUTED = "#6b5035";
const GOLD      = "#8b6a20";

export default function PlayerLoginPage() {
  const tr = useTranslation();
  const [settings, setSettings] = useState(false);
  const [entering, setEntering] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError]       = useState("");
  const [loading, setLoading]   = useState(false);
  const screen = useRef<HTMLElement>(null);
  const router = useRouter();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    unlockLoginAudio();
    setLoading(true);
    setError("");

    const res = await fetch("/api/auth/player-login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    }).catch(() => null);

    if (res?.ok) {
      if (screen.current) coverCityEntrance(screen.current);
      setEntering(true);
      setPassword("");
      router.replace("/");
    } else {
      discardLoginAudio();
      const data = await res?.json().catch(() => ({}));
      setError(data?.error ?? "Network error.");
      setLoading(false);
    }
  }

  if (entering) return <CityLoader line="Loading city…" />;

  return (
    <main
      ref={screen}
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "radial-gradient(ellipse at 50% 30%, #1a120a 0%, #0d0804 60%, #080502 100%)",
      }}
    >
      {/* Decorative ambient glow */}
      <div style={{
        position: "fixed",
        top: "30%",
        left: "50%",
        transform: "translate(-50%, -50%)",
        width: "600px",
        height: "400px",
        background: "radial-gradient(ellipse, rgba(139,106,32,0.06) 0%, transparent 70%)",
        pointerEvents: "none",
      }} />

      <div
        style={{
          width: "min(420px, 92vw)",
          background: "var(--civic-parchment)",
          border: "1px solid rgba(139,106,48,0.45)",
          boxShadow: "0 32px 96px rgba(0,0,0,0.9), 0 0 0 4px rgba(139,106,48,0.08), inset 0 1px 0 rgba(255,255,255,0.5)",
          borderRadius: "3px",
          padding: "36px 36px 32px",
          position: "relative",
        }}
      >
        {/* Top ornament */}
        <div style={{ textAlign: "center", marginBottom: "20px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "12px" }}>
            <div style={{ flex: 1, height: "2px", background: `linear-gradient(90deg, transparent, ${GOLD})` }} />
            <span style={{ color: GOLD, fontSize: "13px", letterSpacing: "0.2em" }}>✦ ✦ ✦</span>
            <div style={{ flex: 1, height: "2px", background: `linear-gradient(90deg, ${GOLD}, transparent)` }} />
          </div>

          <h1 style={{
            fontFamily: "var(--font-cinzel), serif",
            fontSize: "clamp(20px, 4vw, 28px)",
            color: INK,
            letterSpacing: "0.1em",
            lineHeight: 1.1,
            margin: "0 0 6px",
          }}>
            {tr("City of Leilon")}
          </h1>

          <p style={{
            fontFamily: "var(--font-cinzel), serif",
            fontSize: "11px",
            color: INK_MUTED,
            fontStyle: "italic",
            letterSpacing: "0.14em",
            margin: "0 0 12px",
          }}>
            {tr("Adventurers' Register")}
          </p>

          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <div style={{ flex: 1, height: "1px", background: `${GOLD}60` }} />
            <div style={{ width: "5px", height: "5px", borderRadius: "50%", background: GOLD }} />
            <div style={{ flex: 1, height: "1px", background: `${GOLD}60` }} />
          </div>
        </div>

        {/* Notice text */}
        <p style={{
          fontSize: "12px",
          color: INK_MUTED,
          fontStyle: "italic",
          lineHeight: 1.6,
          textAlign: "center",
          margin: "0 0 20px",
        }}>
          {tr("Entry is restricted to those bearing the city seal.")}
          <br />{tr("Present your passphrase to proceed.")}
        </p>

        {/* Form */}
        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          <PasswordInput
            aria-label={tr("Passphrase")}
            theme="parchment"
            placeholder={tr("Passphrase")}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoFocus
            style={{
              width: "100%",
              boxSizing: "border-box",
              padding: "10px 14px",
              borderRadius: "3px",
              border: `1px solid rgba(139,106,48,0.4)`,
              background: "rgba(255,248,220,0.7)",
              color: INK,
              fontSize: "16px",
              fontFamily: "inherit",
              outline: "none",
            }}
            onFocus={(e) => (e.currentTarget.style.borderColor = GOLD)}
            onBlur={(e) => (e.currentTarget.style.borderColor = "rgba(139,106,48,0.4)")}
          />

          {error && (
            <p style={{
              fontSize: "12px",
              color: "#8b3020",
              fontStyle: "italic",
              margin: 0,
              textAlign: "center",
            }}>
              {tr(error)}
            </p>
          )}

          <button
            type="submit"
            disabled={loading || !password}
            style={{
              width: "100%",
              padding: "10px",
              borderRadius: "3px",
              border: `1px solid ${GOLD}`,
              background: loading || !password
                ? "rgba(139,106,32,0.15)"
                : "rgba(139,106,32,0.20)",
              color: loading || !password ? `${INK_MUTED}80` : INK,
              fontFamily: "var(--font-cinzel), serif",
              fontSize: "12px",
              fontWeight: 700,
              letterSpacing: "0.12em",
              cursor: loading || !password ? "not-allowed" : "pointer",
              transition: "background 0.15s, color 0.15s",
            }}
            onMouseEnter={(e) => {
              if (!loading && password) e.currentTarget.style.background = "rgba(139,106,32,0.35)";
            }}
            onMouseLeave={(e) => {
              if (!loading && password) e.currentTarget.style.background = "rgba(139,106,32,0.20)";
            }}
          >
            {loading ? tr("Verifying…") : tr("Enter the City")}
          </button>
        </form>
        <button type="button" aria-label={tr("Settings")} title={tr("Settings")} disabled={loading}
          className="absolute right-2 top-2 grid size-9 place-items-center rounded text-[#79581c] hover:bg-[#886122]/10"
          onClick={() => setSettings(true)}><Settings size={18} /></button>
        {settings && <PlayerSettings onClose={() => setSettings(false)} />}

        {/* Bottom ornament */}
        <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "20px" }}>
          <div style={{ flex: 1, height: "1px", background: `${GOLD}40` }} />
          <span style={{ color: `${GOLD}70`, fontSize: "10px" }}>✦</span>
          <div style={{ flex: 1, height: "1px", background: `${GOLD}40` }} />
        </div>
      </div>
    </main>
  );
}
