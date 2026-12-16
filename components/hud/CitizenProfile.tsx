"use client";

import { useState } from "react";
import { Coins, Wheat, Axe, Fish, Hammer, Shield, Heart, Users, Sprout, Anvil } from "lucide-react";
import { usePortraitUrl } from "@/lib/sseClient";
import { canWork, citizenLocationLabel } from "@/lib/names";
import CivicModal from "./CivicModal";
import CitizenTraits from "./CitizenTraits";
import { decayInterval } from "@/lib/traits";
import CitizenMemories from "./CitizenMemories";
import CitizenStatusBadge from "./CitizenStatusBadge";
import CitizenTradeRadar from "./CitizenTradeRadar";
import { citizenRoleLabel, TRADES, tradeForBuilding, tradeLevel, nextTradeLevel } from "@/lib/trades";
import { CitizenActions, WorkLocationPicker, useWorkplace } from "./CitizenActions";
import type { CitizenAssignmentOptions, CitizenWithDetails } from "@/lib/types";

const icons = { construction: Hammer, fishing: Fish, woodcutting: Axe, guarding: Shield, farming: Sprout, crafting: Anvil };
export default function CitizenProfile({ citizen, assignment, onRefresh, professionsEnabled, isDm = false, constructionName, workplaceAvailable, onClose, onViewCitizen }: {
  citizen: CitizenWithDetails;
  assignment: CitizenAssignmentOptions | null;
  onRefresh: () => Promise<void>;
  professionsEnabled: boolean;
  isDm?: boolean;
  constructionName: string | null;
  workplaceAvailable: boolean;
  onClose: () => void;
  onViewCitizen: (id: number) => void;
}) {
  const work = useWorkplace(assignment, onRefresh);
  const disabledReason = work.actionDisabledReason(citizen);
  const [portraitError, setPortraitError] = useState(false);
  const portraitUrl = usePortraitUrl(citizen.portrait);
  const concealed = citizen.concealed === 1 && !isDm;
  const name = concealed ? "???" : `${citizen.firstName} ${citizen.lastName}`;
  const currentTrade = tradeForBuilding(citizen.buildingId);
  const primaryTrade = currentTrade ?? [...TRADES].sort((a, b) => citizen[b.field] - citizen[a.field])[0];
  const orderedTrades = [primaryTrade, ...TRADES.filter((t) => t.id !== primaryTrade.id)];
  const lacksMaterials = assignment?.locations.find(b => b.id === citizen.buildingId)?.lacksMaterials;
  const practising = !lacksMaterials && professionsEnabled && workplaceAvailable && canWork(citizen) && !!currentTrade && (currentTrade.id !== "construction" || !!constructionName);
  const pauseReason = !professionsEnabled ? "Trade bonuses and experience progression are currently inactive." : !canWork(citizen) ? "Practice paused — this citizen is not available for work." : !currentTrade || !workplaceAvailable ? "Assign an available workplace to practise a trade." : lacksMaterials ? "Crafting practice paused until the Barge Yard has materials." : !practising ? "Practice paused — construction experience grows during active building projects." : null;

  return (
    <CivicModal title={name} register="Citizen profile" closeLabel="Close citizen profile"
      subtitle={concealed ? "???" : `${citizen.race} · ${citizen.age} yrs · ${citizenRoleLabel(citizen)}`}
      className="citizen-profile-modal" onClose={onClose}
      actions={!concealed && <CitizenActions citizen={citizen} locked={!!assignment?.locked} disabledReason={disabledReason}
        saving={work.savingId !== null} onChangeLocation={() => work.startEditing(citizen.id)}
        onUnassign={() => void work.assignCitizen(citizen, null)} />}
      leading={<div className="citizen-profile-portrait">
        {portraitUrl && !concealed && !portraitError
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={portraitUrl} alt={name} onError={() => setPortraitError(true)} />
          : concealed ? "??" : `${citizen.firstName[0]}${citizen.lastName[0]}`}
      </div>}>
      <div className="citizen-profile-content">
      <div className="citizen-profile-facts">
        <CitizenStatusBadge status={citizen.status} away={citizen.away} />
        <span>{citizenLocationLabel(citizen)}</span>
        {!concealed && citizen.status !== "dead" && !citizen.draft && <div className="citizen-upkeep">
          <span><Wheat size={14} aria-hidden />{citizen.dailyFood} food / day</span>
          {citizen.dailyWage > 0 && <span><Coins size={14} aria-hidden />{citizen.dailyWage} gold / day</span>}
        </div>}
      </div>
      {citizen.status === "exhausted" && <section className="citizen-profile-section">
        <p>Exhaustion reduces output to 25% of normal. Leave this citizen unassigned for one full day to recover.</p>
      </section>}
      {work.error && !work.editingId && <p role="alert" className="citizen-profile-section">{work.error}</p>}
      {work.notice && <p role="status" className="sr-only">{work.notice}</p>}
      {!concealed && citizen.description && <section className="citizen-profile-section"><p>{citizen.description}</p></section>}
      {!concealed && <CitizenTraits citizen={citizen} />}
      {!concealed && canWork(citizen) && <section className="citizen-profile-section">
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
          const untilDecay = Math.max(1, decayInterval(citizen) - citizen[trade.idleField]);
          return <div key={trade.id} className={`citizen-profile-trade ${index === 0 ? "is-primary" : ""}`}>
            <div className="citizen-profile-trade-row"><span className="citizen-profile-trade-icon"><Icon size={18} /></span><div className="citizen-profile-trade-name"><h4>{trade.name}</h4><p>{level.name} · {active && practising ? "Currently practising" : `${days} days of experience`}</p></div><div className="citizen-profile-efficiency"><strong>{Math.round(level.efficiency * 100)}%</strong><span>{trade.id === "guarding" ? "Proficiency" : professionsEnabled && active && canWork(citizen) ? "Efficiency" : "When practising"}</span></div></div>
            {professionsEnabled && !isPractising && days > 0 && citizen.status !== "dead" && citizen.draft !== 1 && <p className="citizen-profile-decay">Without practice: loses 1 experience day in {untilDecay} day{untilDecay === 1 ? "" : "s"}.</p>}
            {index === 0 && <><div className="citizen-profile-progress" role="progressbar" aria-label={`${trade.name} progress`} aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${progress}%` }} /></div><div className="citizen-profile-progress-label"><span>{days} days of experience</span><span>{next ? `${next.days - days} days to ${next.name} · ${Math.round(next.efficiency * 100)}%` : "Mastery achieved"}</span></div></>}
          </div>;
        })}
          </div>
        </div>
      </section>}
      {!concealed && <div className="citizen-profile-personal">
        <section className="citizen-profile-section">
          <div className="citizen-profile-section-title"><h3>Family & connections</h3></div>
          {citizen.relatives.length === 0 && <p className="citizen-profile-connections">No family relationships recorded.</p>}
          <ul className="citizen-profile-relatives">{citizen.relatives.map((relative) => <li key={`${relative.relationship}-${relative.id}`}>
            {relative.relationship === "spouse" ? <Heart size={15} /> : <Users size={15} />}
            <span className="citizen-family-role">{relative.label}</span>
            <button type="button" onClick={() => onViewCitizen(relative.id)} aria-label={`View profile of ${relative.name}`}>{relative.name}</button>
            {relative.deceased && <span className="citizen-family-deceased">Deceased</span>}
          </li>)}</ul>
        </section>
        <CitizenMemories key={citizen.id} citizenId={citizen.id} />
      </div>}
      {concealed && <section className="citizen-profile-section"><p>This citizen’s identity has not been revealed.</p></section>}
      {isDm && citizen.notes && <section className="citizen-profile-section"><h3>DM notes</h3><p>{citizen.notes}</p></section>}
      </div>
      {work.editingId === citizen.id && assignment && canWork(citizen) && (
        <WorkLocationPicker citizen={citizen} assignment={assignment} professionsEnabled={professionsEnabled}
          lockReason={disabledReason} saving={work.savingId !== null} error={work.error}
          onClose={work.closePicker} onAssign={(id) => void work.assignCitizen(citizen, id)} />
      )}
    </CivicModal>
  );
}
