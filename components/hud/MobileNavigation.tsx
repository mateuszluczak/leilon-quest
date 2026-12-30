"use client";

import { useTranslation } from "@/lib/i18n";
import { MobileBackProvider } from "./MobileBack";
import { createContext, useContext, type ReactNode } from "react";
import { DraftingCompass, Building2, ChartColumn, ScrollText, Swords, Users } from "lucide-react";

export type MobileSection = "city" | "citizens" | "economy" | "tech" | "quests" | "gazette";
export type LocateCitizen = (person: import("@/lib/walkers").WalkerProfile, notable: boolean) => boolean;
type Navigation = { locateCitizen?: LocateCitizen; active: MobileSection; onNavigate: (section: MobileSection) => void; mobile: boolean };
const Context = createContext<Navigation | null>(null);
export function MobileNavigationProvider({ value, children }: { value: Navigation; children: ReactNode }) {
  return <Context.Provider value={value}><MobileBackProvider mobile={value.mobile}>{children}</MobileBackProvider></Context.Provider>;
}
export function useMobileNavigation() { return useContext(Context); }
const sections = [
  { id: "city", label: "City", Icon: Building2 },
  { id: "citizens", label: "Citizens", Icon: Users },
  { id: "economy", label: "Economy", Icon: ChartColumn },
  { id: "tech", label: "Guild", Icon: DraftingCompass },
  { id: "quests", label: "Quests", Icon: Swords },
  { id: "gazette", label: "Chronicle", Icon: ScrollText },
] as const;
export default function MobileNavigation() {
  const tr = useTranslation();
  const navigation = useMobileNavigation();
  if (!navigation?.mobile) return null;
  return <nav className="mobile-navigation" aria-label={tr("City navigation")}>{sections.map(({ id, label, Icon }) => <button type="button" key={id}
    aria-current={navigation.active === id ? "page" : undefined} onClick={() => navigation.onNavigate(id)}><Icon size={20} /><span>{tr.nav(label)}</span></button>)}</nav>;
}
