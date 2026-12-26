"use client";

import { useTranslation } from "@/lib/i18n";
import { useState } from "react";
import type { City } from "@/lib/schema";
import { FULL_HOUSING_PENALTY_PERCENT } from "@/lib/game-data";
import { clampMorale } from "@/lib/resources";

interface ResourceManagerProps {
  city: City;
  moraleModifier: number;
  onAction: (url: string, body: object) => Promise<void>;
}

export default function ResourceManager({ city, moraleModifier, onAction }: ResourceManagerProps) {
  const tr = useTranslation();
  const [gold, setGold] = useState(0);
  const [materials, setMaterials] = useState(0);
  const [food, setFood] = useState(0);
  const [reason, setReason] = useState("");

  const [moraleTarget, setMoraleTarget] = useState(city.morale);
  const [moraleReason, setMoraleReason] = useState("");

  async function handleResourceSubmit(e: React.FormEvent) {
    e.preventDefault();
    await onAction("/api/admin/resources", { gold, materials, food, reason });
    setGold(0);
    setMaterials(0);
    setFood(0);
    setReason("");
  }

  async function handleMoraleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await onAction("/api/admin/resources", { moraleTo: moraleTarget, reason: moraleReason });
    setMoraleTarget(moraleTarget); // keep target (DM may want to adjust further)
    setMoraleReason("");
  }

  const effectiveMorale = clampMorale(moraleTarget + moraleModifier);

  return (
    <div className="max-w-lg space-y-8">
      {/* ── Gold / Materials / Food ── */}
      <form onSubmit={handleResourceSubmit} className="space-y-5">
        <p className="text-sm text-stone-400">
          {tr("Adjust city resources. Use negative numbers to deduct. Values are clamped at 0.")}
        </p>

        {/* Current totals */}
        <div className="flex gap-4 rounded-xl border border-stone-700/50 bg-stone-900/50 p-4">
          <Stat label={tr("Gold")} value={city.gold} color="text-amber-400" />
          <Stat label={tr("Materials")} value={city.materials} color="text-sky-400" />
          <Stat label={tr("Food")} value={city.food} color="text-orange-400" />
        </div>

        {/* Adjustments */}
        <div className="space-y-3">
          <ResourceInput label={tr("Gold")} value={gold} onChange={setGold} color="text-amber-400" />
          <ResourceInput label={tr("Materials")} value={materials} onChange={setMaterials} color="text-sky-400" />
          <ResourceInput label={tr("Food")} value={food} onChange={setFood} color="text-orange-400" />
        </div>

        {/* Reason */}
        <div>
          <label className="mb-1.5 block text-xs font-bold uppercase tracking-widest text-stone-500">
            {tr("Reason")} <span className="text-red-500">*</span>
          </label>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={tr("e.g. Players found a merchant's cache...")}
            rows={2}
            required
            className="w-full rounded-lg border border-stone-700/60 bg-stone-800/60 px-3 py-2 text-sm text-stone-100 placeholder-stone-600 focus:border-amber-600/60 focus:outline-none resize-none"
          />
        </div>

        <button
          type="submit"
          disabled={gold === 0 && materials === 0 && food === 0}
          className="w-full rounded-lg bg-amber-700 px-4 py-2 text-sm font-semibold text-amber-100 transition hover:bg-amber-600 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {tr("Apply Adjustment")}
        </button>
      </form>

      {/* ── Morale ── */}
      <form onSubmit={handleMoraleSubmit} className="space-y-5 border-t border-stone-800 pt-6">
        <div>
          <h3 className="text-sm font-bold text-stone-300 mb-1">{tr("Morale")}</h3>
          <p className="text-xs text-stone-500">
            {tr("Base morale set by DM. Each missing grave costs 5 morale (up to 40). The housing penalty reaches its cap when")} {FULL_HOUSING_PENALTY_PERCENT}{tr("% of residents in town lack homes. Missed meals cost 20 the next day. Debt costs 10 plus 5 per additional day (up to 40).")}
          </p>
        </div>

        {/* Current morale display */}
        <div className="flex gap-4 rounded-xl border border-stone-700/50 bg-stone-900/50 p-4">
          <div className="flex flex-col">
            <span className={`text-lg font-bold tabular-nums ${city.morale > 0 ? "text-green-400" : city.morale < 0 ? "text-red-400" : "text-stone-400"}`}>
              {city.morale > 0 ? "+" : ""}{city.morale}
            </span>
            <span className="text-[10px] text-stone-500">{tr("Base")}</span>
          </div>
          {moraleModifier !== 0 && (
            <div className="flex flex-col">
              <span className={`text-lg font-bold tabular-nums ${moraleModifier < 0 ? "text-red-400" : "text-green-400"}`}>
                {moraleModifier > 0 ? "+" : ""}{moraleModifier}
              </span>
              <span className="text-[10px] text-stone-500">{tr("Modifiers")}</span>
            </div>
          )}
          <div className="flex flex-col">
            <span className={`text-lg font-bold tabular-nums ${effectiveMorale > 0 ? "text-green-400" : effectiveMorale < 0 ? "text-red-400" : "text-stone-400"}`}>
              {effectiveMorale > 0 ? "+" : ""}{effectiveMorale}%
            </span>
            <span className="text-[10px] text-stone-500">{tr("Effective")}</span>
          </div>
        </div>

        {/* Slider + number input */}
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <span className="w-10 text-xs text-stone-500 text-right">−100</span>
            <input
              type="range"
              min={-100}
              max={100}
              step={5}
              value={moraleTarget}
              onChange={(e) => setMoraleTarget(Number(e.target.value))}
              className="flex-1 accent-amber-500"
            />
            <span className="w-10 text-xs text-stone-500">+100</span>
          </div>
          <div className="flex items-center justify-center gap-2">
            {[-25, -10, -5].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setMoraleTarget(Math.max(-100, moraleTarget + d))}
                className="rounded px-2 py-1 text-xs text-stone-400 hover:text-stone-200 border border-stone-700 hover:border-stone-500 transition"
              >
                {d}
              </button>
            ))}
            <input
              type="number"
              min={-100}
              max={100}
              value={moraleTarget}
              onChange={(e) => setMoraleTarget(Math.max(-100, Math.min(100, parseInt(e.target.value) || 0)))}
              className="w-20 rounded-lg border border-stone-700/60 bg-stone-800/60 px-2 py-1 text-center text-sm text-stone-100 focus:border-amber-600/60 focus:outline-none tabular-nums"
            />
            {[5, 10, 25].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setMoraleTarget(Math.min(100, moraleTarget + d))}
                className="rounded px-2 py-1 text-xs text-stone-400 hover:text-stone-200 border border-stone-700 hover:border-stone-500 transition"
              >
                +{d}
              </button>
            ))}
          </div>
          {moraleTarget !== city.morale && (
            <p className="text-xs text-center text-stone-500">
              {tr("Change:")} <span className={moraleTarget > city.morale ? "text-green-400" : "text-red-400"}>
                {moraleTarget > city.morale ? "+" : ""}{moraleTarget - city.morale}
              </span>
              {" → "}{tr("new effective morale:")}{" "}
              <span className={effectiveMorale > 0 ? "text-green-400" : effectiveMorale < 0 ? "text-red-400" : "text-stone-400"}>
                {effectiveMorale > 0 ? "+" : ""}{effectiveMorale}%
              </span>
            </p>
          )}
        </div>

        {/* Reason */}
        <div>
          <label className="mb-1.5 block text-xs font-bold uppercase tracking-widest text-stone-500">
            {tr("Reason")} <span className="text-red-500">*</span>
          </label>
          <textarea
            value={moraleReason}
            onChange={(e) => setMoraleReason(e.target.value)}
            placeholder={tr("e.g. Citizens morale improved after defeating the goblin threat...")}
            rows={2}
            required
            className="w-full rounded-lg border border-stone-700/60 bg-stone-800/60 px-3 py-2 text-sm text-stone-100 placeholder-stone-600 focus:border-amber-600/60 focus:outline-none resize-none"
          />
        </div>

        <button
          type="submit"
          disabled={moraleTarget === city.morale}
          className="w-full rounded-lg bg-emerald-800 px-4 py-2 text-sm font-semibold text-emerald-100 transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {tr("Set Morale")}
        </button>
      </form>
    </div>
  );
}

function fmtN(n: number): string {
  const r = Math.round(n * 10) / 10;
  return r % 1 === 0 ? String(r) : r.toFixed(1);
}

function Stat({ label, value, color }: { label: string; value: number; color: string }) {
  const tr = useTranslation();
  return (
    <div className="flex flex-col items-center">
      <span className={`text-lg font-bold tabular-nums ${color}`}>{fmtN(value)}</span>
      <span className="text-[10px] text-stone-500">{tr(label)}</span>
    </div>
  );
}

function ResourceInput({
  label,
  value,
  onChange,
  color,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  color: string;
}) {
  const tr = useTranslation();
  return (
    <div className="flex items-center gap-3">
      <label className={`w-24 text-sm font-semibold ${color}`}>{tr(label)}</label>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onChange(value - 10)}
          className="rounded px-2 py-1 text-xs text-stone-400 hover:text-stone-200 border border-stone-700 hover:border-stone-500 transition"
        >
          -10
        </button>
        <button
          type="button"
          onClick={() => onChange(value - 1)}
          className="rounded px-2 py-1 text-xs text-stone-400 hover:text-stone-200 border border-stone-700 hover:border-stone-500 transition"
        >
          -1
        </button>
        <input
          type="number"
          value={value}
          onChange={(e) => onChange(parseInt(e.target.value) || 0)}
          className="w-20 rounded-lg border border-stone-700/60 bg-stone-800/60 px-2 py-1 text-center text-sm text-stone-100 focus:border-amber-600/60 focus:outline-none tabular-nums"
        />
        <button
          type="button"
          onClick={() => onChange(value + 1)}
          className="rounded px-2 py-1 text-xs text-stone-400 hover:text-stone-200 border border-stone-700 hover:border-stone-500 transition"
        >
          +1
        </button>
        <button
          type="button"
          onClick={() => onChange(value + 10)}
          className="rounded px-2 py-1 text-xs text-stone-400 hover:text-stone-200 border border-stone-700 hover:border-stone-500 transition"
        >
          +10
        </button>
      </div>
    </div>
  );
}
