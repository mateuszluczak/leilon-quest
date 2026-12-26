"use client";

import { createContext, useContext, useEffect, useSyncExternalStore, type ReactNode } from "react";
import { translate, type Language } from "./translate";

const key = "leilon_language";
const Context = createContext<Language>("en");
function readLanguage(): Language {
  try { return localStorage.getItem(key) === "en" ? "en" : "pl"; }
  catch { return "pl"; }
}
function subscribe(update: () => void) {
  window.addEventListener("storage", update);
  window.addEventListener(key, update);
  return () => {
    window.removeEventListener("storage", update);
    window.removeEventListener(key, update);
  };
}
export function LanguageProvider({ children }: { children: ReactNode }) {
  const language = useSyncExternalStore(subscribe, readLanguage, () => "pl" as const);
  useEffect(() => { document.documentElement.lang = language; }, [language]);
  return <Context.Provider value={language}>{children}</Context.Provider>;
}
export function useTranslation() {
  return translate[useContext(Context)];
}
export function LanguagePicker() {
  const language = useContext(Context);
  return <fieldset className="flex items-center justify-between gap-2">
    <legend className="float-left">{language === "pl" ? "Język" : "Language"}</legend>
    <div className="flex rounded border border-[#bc994d]/50 p-0.5">
      {(["pl", "en"] as const).map(code => (
        <button key={code} type="button" lang={code} aria-pressed={language === code}
          className="rounded-sm px-3 py-1 text-sm hover:bg-[#bc994d]/20 aria-pressed:bg-[#ead299] aria-pressed:text-[#24180e]"
          onClick={() => {
            localStorage.setItem(key, code);
            window.dispatchEvent(new Event(key));
          }}>{code === "pl" ? "Polski" : "English"}</button>
      ))}
    </div>
  </fieldset>;
}
