"use client";

import { useEffect, useRef, useState } from "react";
import { Axe, Fish, Hammer, Shield, Heart, Users, X } from "lucide-react";
import { usePortraitUrl } from "@/lib/sseClient";
import { canWork, citizenTypeLabel } from "@/lib/names";
import CitizenStatusBadge from "./CitizenStatusBadge";
import CitizenTradeRadar from "./CitizenTradeRadar";
import { TRADE_DECAY_INTERVAL, TRADES, tradeForBuilding, tradeLevel, nextTradeLevel } from "@/lib/trades";
import type { CitizenWithDetails } from "@/lib/types";

const icons = { construction: Hammer, fishing: Fish, woodcutting: Axe, guarding: Shield };
export default function CitizenProfile({ citizen, professionsEnabled, isDm = false, constructionName, workplaceAvailable, onClose, onViewCitizen }: {
  citizen: CitizenWithDetails;
  professionsEnabled: boolean;
  isDm?: boolean;
  constructionName: string | null;
  workplaceAvailable: boolean;
  onClose: () => void;
  onViewCitizen: (id: number) => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [portraitError, setPortraitError] = useState(false);
  const portraitUrl = usePortraitUrl(citizen.portrait);
  const concealed = citizen.concealed === 1 && !isDm;
  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  const name = concealed ? "???" : `${citizen.firstName} ${citizen.lastName}`;
  const currentTrade = tradeForBuilding(citizen.buildingId);
  const primaryTrade = currentTrade ?? [...TRADES].sort((a, b) => citizen[b.field] - citizen[a.field])[0];
  const orderedTrades = [primaryTrade, ...TRADES.filter((t) => t.id !== primaryTrade.id)];
  const practising = professionsEnabled && workplaceAvailable && canWork(citizen) && !!currentTrade && (currentTrade.id !== "construction" || !!constructionName);
  const pauseReason = !professionsEnabled ? "Trade bonuses and experience progression are currently inactive." : !canWork(citizen) ? "Practice paused — this citizen is not available for work." : !currentTrade || !workplaceAvailable ? "Assign an available workplace to practise a trade." : !practising ? "Practice paused — construction experience grows during active building projects." : null;

  return (
    <dialog ref={dialogRef} className="citizen-location-dialog citizen-profile-dialog" aria-labelledby="citizen-profile-title"
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => {
        event.stopPropagation();
        if (event.target === event.currentTarget) {
          const rect = event.currentTarget.getBoundingClientRect();
          if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onClose();
        }
      }}>
      <div className="citizen-profile-top"><span>Register of Leilon · Citizen profile</span><button type="button" className="citizen-location-close" aria-label="Close citizen profile" onClick={onClose}><X size={18} /></button></div>
      <header className="citizen-profile-identity">
        <div className="citizen-profile-portrait">
          {portraitUrl && !concealed && !portraitError
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={portraitUrl} alt={name} onError={() => setPortraitError(true)} />
            : concealed ? "??" : `${citizen.firstName[0]}${citizen.lastName[0]}`}
        </div>
        <div><h2 id="citizen-profile-title">{name}</h2><p>{concealed ? "???" : `${citizen.race} · ${citizen.age} yrs · ${citizen.npcRole ?? citizenTypeLabel(citizen)}`}</p>
          <div className="citizen-profile-facts"><CitizenStatusBadge status={citizen.status} away={citizen.away} /><span>{citizen.buildingName ? `At ${citizen.buildingName}` : "Unassigned"}</span></div>
        </div>
      </header>
      {!concealed && citizen.description && <section className="citizen-profile-section"><p>{citizen.description}</p></section>}
      {!concealed && citizen.role !== "notable" && <section className="citizen-profile-section">
        <div className="citizen-profile-section-title"><h3>Trades & experience</h3></div>
        {pauseReason && <p className="citizen-profile-pause">{pauseReason}</p>}
        <div className="citizen-profile-skills">
          <CitizenTradeRadar citizen={citizen} activeTradeId={currentTrade?.id ?? null} />
          <div className="citizen-profile-skill-list">
        {orderedTrades.map((trade, index) => {
          const days = citizen[trade.field];
          const level = tradeLevel(days);
          const next = nextTradeLevel(days);
          const progress = next ? (days - level.days) / (next.days - level.days) * 100 : 100;
          const Icon = icons[trade.id];
          const active = trade.id === currentTrade?.id;
          const isPractising = active && practising;
          const untilDecay = TRADE_DECAY_INTERVAL - citizen[trade.idleField];
          return <div key={trade.id} className={`citizen-profile-trade ${index === 0 ? "is-primary" : ""}`}>
            <div className="citizen-profile-trade-row"><span className="citizen-profile-trade-icon"><Icon size={18} /></span><div className="citizen-profile-trade-name"><h4>{trade.name}</h4><p>{level.name} · {active && practising ? "Currently practising" : `${days} days of experience`}</p></div><div className="citizen-profile-efficiency"><strong>{Math.round(level.efficiency * 100)}%</strong><span>{trade.id === "guarding" ? "Proficiency" : professionsEnabled && active && canWork(citizen) ? "Efficiency" : "When practising"}</span></div></div>
            {professionsEnabled && !isPractising && days > 0 && citizen.status !== "dead" && citizen.draft !== 1 && <p className="citizen-profile-decay">Without practice: loses 1 experience day in {untilDecay} day{untilDecay === 1 ? "" : "s"}.</p>}
            {index === 0 && <><div className="citizen-profile-progress" role="progressbar" aria-label={`${trade.name} progress`} aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${progress}%` }} /></div><div className="citizen-profile-progress-label"><span>{days} days of experience</span><span>{next ? `${next.days - days} days to ${next.name} · ${Math.round(next.efficiency * 100)}%` : "Mastery achieved"}</span></div></>}
          </div>;
        })}
          </div>
        </div>
      </section>}
      {!concealed && <section className="citizen-profile-section">
        <div className="citizen-profile-section-title"><h3>Family & connections</h3></div>
        {citizen.relatives.length === 0 && <p className="citizen-profile-connections">No family relationships recorded.</p>}
        <ul className="citizen-profile-relatives">{citizen.relatives.map((relative) => <li key={`${relative.relationship}-${relative.id}`}>
          {relative.relationship === "spouse" ? <Heart size={15} /> : <Users size={15} />}
          <span className="citizen-family-role">{relative.label}</span>
          <button type="button" onClick={() => onViewCitizen(relative.id)} aria-label={`View profile of ${relative.name}`}>{relative.name}</button>
          {relative.deceased && <span className="citizen-family-deceased">Deceased</span>}
        </li>)}</ul>
      </section>}
      {concealed && <section className="citizen-profile-section"><p>This citizen’s identity has not been revealed.</p></section>}
      {isDm && citizen.notes && <section className="citizen-profile-section"><h3>DM notes</h3><p>{citizen.notes}</p></section>}
    </dialog>
  );
}
