"use client";

import { GoldIcon, FoodIcon } from "@/components/hud/CityIcons";
import { useTranslation } from "@/lib/i18n";
import { useState } from "react";
import { useMobileNavigation } from "./MobileNavigation";
import { Crosshair, Axe, Fish, Hammer, Shield, Heart, Users, Sprout, Anvil } from "lucide-react";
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
  const tr = useTranslation();
  const navigation = useMobileNavigation();
  const [missing, setMissing] = useState<number | null>(null);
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
    <CivicModal title={name} closeLabel={tr("Close citizen profile")}
      subtitle={concealed ? "???" : [tr.race(citizen.race), tr.age(citizen.age), tr.individual(citizenRoleLabel(citizen), citizen.gender)].join(" · ")}
      className="citizen-profile-modal" onClose={onClose}
      actions={!concealed && <div className="flex items-center gap-2">
        {navigation?.locateCitizen && !citizen.away && !citizen.draft && citizen.status !== "dead" &&
          <button type="button" className="civic-modal-close" title={tr("Show on map")} aria-label={tr("Show on map")}
            onClick={() => {
              const {id, age, gender, race, portrait, status, buildingId} = citizen;
              if (!navigation.locateCitizen?.({id, name, age, gender, race, portrait, status, buildingId,
                role:citizenRoleLabel(citizen)}, citizen.role === "notable")) setMissing(citizen.id);
              else onClose();
            }}><Crosshair size={18} /></button>}
        <CitizenActions citizen={citizen} locked={!!assignment?.locked} disabledReason={disabledReason}
        saving={work.savingId !== null} onChangeLocation={() => work.startEditing(citizen.id)}
        onUnassign={() => void work.assignCitizen(citizen, null)} /></div>}
      leading={<div className="citizen-profile-portrait">
        {portraitUrl && !concealed && !portraitError
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={portraitUrl} alt={name} onError={() => setPortraitError(true)} />
          : concealed ? "??" : `${citizen.firstName[0]}${citizen.lastName[0]}`}
      </div>}>
      <div className="citizen-profile-content">
      {missing === citizen.id && <p role="status">{tr("Current location unknown.")}</p>}
      <div className="citizen-profile-facts">
        <CitizenStatusBadge offDuty={citizen.offDuty} gender={citizen.gender} status={citizen.status} away={citizen.away} />
        <span>{tr(citizenLocationLabel(citizen))}</span>
        {!concealed && citizen.status !== "dead" && !citizen.draft && <div className="citizen-upkeep">
          <span><FoodIcon size={17}/>{citizen.dailyFood} {tr("food / day")}</span>
          {citizen.dailyWage > 0 && <span><GoldIcon size={17}/>{citizen.dailyWage} {tr("gold / day")}</span>}
        </div>}
      </div>
      {citizen.status === "exhausted" && <section className="citizen-profile-section">
        <p>{tr("Exhaustion reduces output to 25% of normal. Leave this citizen unassigned for one full day to recover.")}</p>
      </section>}
      {work.error && !work.editingId && <p role="alert" className="citizen-profile-section">{tr(work.error)}</p>}
      {work.notice && <p role="status" className="sr-only">{tr(work.notice)}</p>}
      {!concealed && tr.description(citizen) && <section className="citizen-profile-section"><p>{tr.description(citizen)}</p></section>}
      {!concealed && <CitizenTraits citizen={citizen} />}
      {!concealed && canWork(citizen) && <section className="citizen-profile-section">
        <div className="citizen-profile-section-title"><h3>{tr("Trades & experience")}</h3></div>
        {pauseReason && <p className="citizen-profile-pause">{tr(pauseReason)}</p>}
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
            <div className="citizen-profile-trade-row"><span className="citizen-profile-trade-icon"><Icon size={18} /></span><div className="citizen-profile-trade-name"><h4>{tr(trade.name)}</h4><p>{tr.individual(level.name, citizen.gender)} · {active && practising ? tr("Currently practising") : tr.format("{0} days of experience", days)}</p></div><div className="citizen-profile-efficiency"><strong>{Math.round(level.efficiency * 100)}%</strong><span>{trade.id === "guarding" ? tr("Proficiency") : professionsEnabled && active && canWork(citizen) ? tr("Efficiency") : tr("When practising")}</span></div></div>
            {professionsEnabled && !isPractising && days > 0 && citizen.status !== "dead" && citizen.draft !== 1 && <p className="citizen-profile-decay">{tr("Without practice: loses 1 experience day in")} {untilDecay} {tr.noun(untilDecay, "day")}.</p>}
            {index === 0 && <><div className="citizen-profile-progress" role="progressbar" aria-label={tr.format("{0} progress", tr(trade.name))} aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${progress}%` }} /></div><div className="citizen-profile-progress-label"><span>{days} {tr("days of experience")}</span><span>{next ? tr.format("{0} days to {1} · {2}%", next.days - days, tr.individual(next.name, citizen.gender), Math.round(next.efficiency * 100)) : tr("Mastery achieved")}</span></div></>}
          </div>;
        })}
          </div>
        </div>
      </section>}
      {!concealed && <div className="citizen-profile-personal">
        <section className="citizen-profile-section">
          <div className="citizen-profile-section-title"><h3>{tr("Family & connections")}</h3></div>
          {citizen.relatives.length === 0 && <p className="citizen-profile-connections">{tr("No family relationships recorded.")}</p>}
          <ul className="citizen-profile-relatives">{citizen.relatives.map((relative) => <li key={`${relative.relationship}-${relative.id}`}>
            {relative.relationship === "spouse" ? <Heart size={15} /> : <Users size={15} />}
            <span className="citizen-family-role">{tr(relative.label)}</span>
            <button type="button" onClick={() => onViewCitizen(relative.id)} aria-label={tr.format("View profile of {0}", relative.name)}>{relative.name}</button>
            {relative.deceased && <span className="citizen-family-deceased">{tr.language === "pl" ? "Nie żyje" : "Deceased"}</span>}
          </li>)}</ul>
        </section>
        <CitizenMemories key={citizen.id} citizenId={citizen.id} />
      </div>}
      {concealed && <section className="citizen-profile-section"><p>{tr("This citizen’s identity has not been revealed.")}</p></section>}
      {isDm && citizen.notes && <section className="citizen-profile-section"><h3>{tr("DM notes")}</h3><p>{citizen.notes}</p></section>}
      </div>
      {work.editingId === citizen.id && assignment && canWork(citizen) && (
        <WorkLocationPicker citizen={citizen} assignment={assignment} professionsEnabled={professionsEnabled}
          lockReason={disabledReason} saving={work.savingId !== null} error={work.error}
          onClose={work.closePicker} onAssign={(id) => void work.assignCitizen(citizen, id)} />
      )}
    </CivicModal>
  );
}
