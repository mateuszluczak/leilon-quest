"use client";

import { useState } from "react";

interface PopulationManagerProps {
  healthy: number;
  injured: number;
  onAction: (url: string, body: object) => Promise<void>;
}

export default function PopulationManager({
  healthy,
  injured,
  onAction,
}: PopulationManagerProps) {
  const [newHealthy, setNewHealthy] = useState(healthy);
  const [newInjured, setNewInjured] = useState(injured);
  const [deathCount, setDeathCount] = useState(1);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await onAction("/api/admin/population", { healthy: newHealthy, injured: newInjured });
  }

  async function handleRecordDeaths(e: React.FormEvent) {
    e.preventDefault();
    await onAction("/api/admin/deaths", { count: deathCount });
    setDeathCount(1);
  }

  const total = newHealthy + newInjured;

  return (
    <div className="max-w-sm space-y-5">
    <form onSubmit={handleSubmit} className="space-y-5">
      <p className="text-sm text-stone-400">
        Track healthy and injured citizens. Injured population is housed at the Temple. Total population updates automatically.
      </p>

      {/* Current state */}
      <div className="flex gap-4 rounded-xl border border-stone-700/50 bg-stone-900/50 p-4">
        <div className="flex flex-col items-center">
          <span className="text-2xl font-bold text-green-400">{healthy}</span>
          <span className="text-xs text-stone-500">Healthy</span>
        </div>
        <div className="flex flex-col items-center">
          <span className="text-2xl font-bold text-red-400">{injured}</span>
          <span className="text-xs text-stone-500">Injured</span>
        </div>
        <div className="flex flex-col items-center">
          <span className="text-2xl font-bold text-stone-300">{healthy + injured}</span>
          <span className="text-xs text-stone-500">Total</span>
        </div>
      </div>

      <div className="space-y-3">
        <NumberField
          label="Healthy"
          value={newHealthy}
          onChange={setNewHealthy}
          color="text-green-400"
        />
        <NumberField
          label="Injured (Temple)"
          value={newInjured}
          onChange={setNewInjured}
          color="text-red-400"
        />

        <div className="rounded-lg border border-stone-700/40 bg-stone-900/40 px-3 py-2 flex justify-between text-sm">
          <span className="text-stone-500">New total:</span>
          <span className="font-bold text-stone-200">{total}</span>
        </div>
      </div>

      <button
        type="submit"
        className="w-full rounded-lg bg-amber-700 px-4 py-2 text-sm font-semibold text-amber-100 transition hover:bg-amber-600"
      >
        Update Population
      </button>
    </form>

    {/* Death recording */}
    <form onSubmit={handleRecordDeaths} className="mt-6 space-y-3 border-t border-stone-800 pt-5">
      <h3 className="text-xs font-bold uppercase tracking-widest text-stone-500">
        Record Deaths
      </h3>
      <p className="text-sm text-stone-400">
        Removes citizens from population and adds them to the graveyard tally.
      </p>
      <div className="flex items-center gap-3">
        <label className="w-32 text-sm font-semibold text-red-400">Deceased</label>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setDeathCount(Math.max(1, deathCount - 1))}
            className="rounded px-2 py-1 text-xs text-stone-400 hover:text-stone-200 border border-stone-700 hover:border-stone-500 transition"
          >
            −
          </button>
          <input
            type="number"
            min={1}
            value={deathCount}
            onChange={(e) => setDeathCount(Math.max(1, parseInt(e.target.value) || 1))}
            className="w-20 rounded-lg border border-stone-700/60 bg-stone-800/60 px-2 py-1 text-center text-sm text-stone-100 focus:border-red-600/60 focus:outline-none tabular-nums"
          />
          <button
            type="button"
            onClick={() => setDeathCount(deathCount + 1)}
            className="rounded px-2 py-1 text-xs text-stone-400 hover:text-stone-200 border border-stone-700 hover:border-stone-500 transition"
          >
            +
          </button>
        </div>
      </div>
      <button
        type="submit"
        className="rounded-lg bg-red-900 px-4 py-2 text-sm font-semibold text-red-100 transition hover:bg-red-800"
      >
        Record {deathCount} Death{deathCount !== 1 ? "s" : ""}
      </button>
    </form>
    </div>
  );
}

function NumberField({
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
  return (
    <div className="flex items-center gap-3">
      <label className={`w-32 text-sm font-semibold ${color}`}>{label}</label>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onChange(Math.max(0, value - 1))}
          className="rounded px-2 py-1 text-xs text-stone-400 hover:text-stone-200 border border-stone-700 hover:border-stone-500 transition"
        >
          −
        </button>
        <input
          type="number"
          min={0}
          value={value}
          onChange={(e) => onChange(Math.max(0, parseInt(e.target.value) || 0))}
          className="w-20 rounded-lg border border-stone-700/60 bg-stone-800/60 px-2 py-1 text-center text-sm text-stone-100 focus:border-amber-600/60 focus:outline-none tabular-nums"
        />
        <button
          type="button"
          onClick={() => onChange(value + 1)}
          className="rounded px-2 py-1 text-xs text-stone-400 hover:text-stone-200 border border-stone-700 hover:border-stone-500 transition"
        >
          +
        </button>
      </div>
    </div>
  );
}
