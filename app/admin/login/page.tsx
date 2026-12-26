"use client";

import { useTranslation } from "@/lib/i18n";
import { LanguagePicker } from "@/lib/i18n";

import { useState } from "react";
import PasswordInput from "@/components/auth/PasswordInput";
import { useRouter } from "next/navigation";

export default function DmLoginPage() {
  const tr = useTranslation();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });

    if (res.ok) {
      router.push("/admin");
    } else {
      setError("Invalid password.");
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-stone-950">
      <div className="w-full max-w-sm rounded-xl border border-stone-700 bg-stone-900 p-8 shadow-xl">
        <h1 className="mb-2 text-center text-2xl font-bold text-amber-400">
          {tr("Dungeon Master")}
        </h1>
        <p className="mb-6 text-center text-sm text-stone-400">
          {tr("Enter your DM password to access the admin panel.")}
        </p>
        <form onSubmit={handleSubmit} className="space-y-4">
          <PasswordInput
            aria-label={tr("DM password")}
            theme="dark"
            placeholder={tr("Password")}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-lg border border-stone-600 bg-stone-800 px-4 py-2 text-stone-100 placeholder-stone-500 focus:border-amber-500 focus:outline-none"
            autoFocus
          />
          {error && <p className="text-sm text-red-400">{tr(error)}</p>}
          <button
            type="submit"
            disabled={loading || !password}
            className="w-full rounded-lg bg-amber-600 px-4 py-2 font-semibold text-stone-950 transition hover:bg-amber-500 disabled:opacity-50"
          >
            {loading ? tr("Verifying...") : tr("Enter")}
          </button>
        </form>
        <div className="mt-4 text-sm"><LanguagePicker /></div>
      </div>
    </main>
  );
}
