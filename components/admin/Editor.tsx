"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { useTranslation } from "@/lib/i18n";

export default function Editor({title,children,close,dock=false}: { dock?:boolean; title:string; children:ReactNode; close:()=>void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const tr = useTranslation();
  useEffect(()=>{
    const dialog=ref.current!;
    const wide = window.matchMedia("(min-width: 960px) and (min-height: 580px)");
    function show() {
      if (dialog.open) dialog.close();
      if (dock && wide.matches) {
        dialog.show();
        dialog.parentElement?.querySelector('[data-current=true]')?.scrollIntoView({block:"nearest"});
      }
      else dialog.showModal();
    }
    show();
    if (dock) wide.addEventListener("change", show);
    return ()=>{
      wide.removeEventListener("change", show);
      dialog.close();
    };
  },[dock]);
  return <dialog data-editor data-dock={dock || undefined} onKeyDown={e=>{
    if (dock && e.key==="Escape" && !e.defaultPrevented && !e.currentTarget.matches(":modal") && !e.currentTarget.querySelector("dialog[open]")) close();
  }} ref={ref} aria-label={title} onCancel={e=>{e.preventDefault();close();}}>
    <header>
      <h2>{title}</h2>
      <button type="button" aria-label={tr("Close")} onClick={close}><X size={20}/></button>
    </header>
    <div data-editor-content>{children}</div>
    <div data-feedback />
  </dialog>;
}
