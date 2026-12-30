"use client";
import { useState, useEffect } from "react";
import { useTranslation } from "@/lib/i18n";

export default function GazettePush() {
  const pl = useTranslation().language==="pl";
  const [enabled,setEnabled]=useState(false);
  const [state,setState]=useState<"loading"|"ready"|"busy"|"error"|"unsupported">("loading");
  useEffect(()=>{
    if (!("serviceWorker" in navigator && "PushManager" in window && "Notification" in window)) {
      setState("unsupported");
      return;
    }
    navigator.serviceWorker.getRegistration("/").then(reg=>reg?.pushManager.getSubscription())
      .then(sub=>{ setEnabled(!!sub); setState("ready"); }).catch(()=>setState("error"));
  },[]);
  async function toggle() {
    setState("busy");
    let created:PushSubscription | null = null;
    try {
      if (!enabled && await Notification.requestPermission()!=="granted") throw Error();
      await navigator.serviceWorker.register("/gazette-sw.js");
      const reg=await navigator.serviceWorker.ready;
      let sub=await reg.pushManager.getSubscription();
      if (!enabled && !sub) {
        const response=await fetch("/api/push");
        if (!response.ok) throw Error();
        const {publicKey}=await response.json();
        const raw=atob(publicKey.replace(/-/g,"+").replace(/_/g,"/"));
        const applicationServerKey=Uint8Array.from(raw,c=>c.charCodeAt(0));
        created=sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey});
      }
      if (sub) {
        const res=await fetch("/api/push",{method:enabled?"DELETE":"POST",headers:{"Content-Type":"application/json"},
          body:JSON.stringify({...sub.toJSON(),language:pl?"pl":"en"})});
        if (!res.ok) throw Error();
        if (enabled) await sub.unsubscribe();
      }
      setEnabled(!enabled);
      setState("ready");
    } catch {
      setState("error");
      await created?.unsubscribe().catch(()=>{});
    }
  }
  return <fieldset>
    <legend>{pl?"Powiadomienia":"Notifications"}</legend>
    <div>
      {state==="unsupported" ? <p>{pl?"Powiadomienia push są niedostępne w tej przeglądarce.":"Push notifications are unavailable in this browser."}</p> :
        <button type="button" role="switch" aria-checked={enabled} disabled={state==="busy" || state==="loading"} onClick={toggle}
          className="flex w-full items-center justify-between py-1 disabled:opacity-50">
          {pl?"Nowe wpisy w kronice":"New Chronicle entries"}
          <span className={`flex h-5 w-9 items-center rounded-full p-0.5 ${enabled?"justify-end bg-[#b58a39]":"bg-stone-600"}`}>
            <span className="size-4 rounded-full bg-[#211910]" />
          </span>
        </button>}
      {state==="error" && <p role="alert">{pl?"Sprawdź uprawnienia do powiadomień i połączenie z serwerem.":"Check notification permissions and your connection."}</p>}
    </div>
  </fieldset>;
}
