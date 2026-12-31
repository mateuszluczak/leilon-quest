"use client";
import { GoldIcon, MaterialsIcon, FoodIcon, PopulationIcon, MoraleIcon } from "@/components/hud/CityIcons";
import { useTranslation } from "@/lib/i18n";
import { PALISADE_PROJECT } from "@/lib/gates";

import header from "@/components/hud/CityHeader.module.css";
import { useState } from "react";
import { Building2, ChevronRight, Coins, Hammer, House, MapPin, Search, Shield, Users, Wrench } from "lucide-react";
import type { BuildingWithNpcs, CitySnapshot } from "@/lib/types";
import { POINTS_OF_INTEREST, type PointOfInterest } from "@/lib/points-of-interest";
import { PALISADE_UPGRADES, LEVEL_LABEL, BUILDING_BLUEPRINTS, buildingStatusLabel, type Level } from "@/lib/game-data";
import { calculateDailyRates, debtPenalty } from "@/lib/resources";
import { useMobileNavigation } from "@/components/hud/MobileNavigation";

const fmt = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 1 });
const signed = (n: number) => `${n > 0 ? "+" : ""}${fmt(n)}`;
const filters = ["All", "Production", "Workplaces", "Under construction", "Ruined"] as const;
type Filter = typeof filters[number];

export default function BuildingsList({ snapshot, onBuild, onBuildingClick, onPoiClick, onPalisadeClick }: {
  snapshot: CitySnapshot;
  onBuild?: () => void;
  onBuildingClick: (building: BuildingWithNpcs) => void;
  onPoiClick: (point: PointOfInterest) => void;
  onPalisadeClick?: () => void;
}) {
  const tr = useTranslation();
  const { city, buildings, dailyRates, housing, mapSettings } = snapshot;
  const navigation = useMobileNavigation();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("All");
  const palisadeBuilding = buildings.some(b => b.id === PALISADE_PROJECT && b.upgradeEndDate);
  const visible = buildings.filter((b) => b.id !== PALISADE_PROJECT && !mapSettings.hiddenBuildings.includes(b.id));
  const rows = visible.filter((b) => {
    const concealed = mapSettings.concealedBuildings.includes(b.id);
    if (!(concealed ? "???" : tr(b.id==="residential"?"Large house":b.name)).toLowerCase().includes(query.trim().toLowerCase())) return false;
    if (filter === "All") return true;
    if (concealed) return false;
    const stats = BUILDING_BLUEPRINTS[b.id]?.[b.level as Level];
    if (filter === "Ruined") return b.level === "ruined";
    if (filter === "Under construction") return !!b.upgradeEndDate;
    if (filter === "Workplaces") return (stats?.workersMax ?? 0) > 0;
    return (stats?.goldPerWorker ?? 0) > 0 || b.goldPerDay > 0 || b.matsPerDay > 0 || b.foodPerDay > 0 || (stats?.matsPerWorker ?? 0) > 0 || (stats?.foodPerWorker ?? 0) > 0;
  });
  const points = POINTS_OF_INTEREST.filter((point) =>
    filter === "All" && tr(point.name).toLowerCase().includes(query.trim().toLowerCase()));
  const showPalisade = ((filter === "Under construction" && palisadeBuilding) || filter === "All" || (filter === "Ruined" && city.palisadeLevel === 0) || (filter === "Workplaces" && !!snapshot.gates)) && [tr("Palisade"),tr("Palisade Gates"),"Palisada","Palisade"].some(name=>name.toLowerCase().includes(query.trim().toLowerCase()));
  const lowReserves = (["gold", "food"] as const).filter((r) => dailyRates[r] < 0 && city[r] / -dailyRates[r] < 3);
  return <main className={`mobile-city-body ${header.cityBody}`}>
    <div className={header.resources}>
      {(["gold", "materials", "food"] as const).map((r) => {
        const Icon = r === "gold" ? GoldIcon : r === "materials" ? MaterialsIcon : FoodIcon;
        return <button type="button" key={r} onClick={() => navigation?.onNavigate("economy")} aria-label={tr.format("{0}: {1}, {2} per day. Open Economy", r, fmt(city[r]), signed(dailyRates[r]))}>
          <Icon size={16} /><span>{r === "materials" ? tr("Mats") : tr.resource(r)}</span><strong>{fmt(city[r])}</strong>
          <small className={dailyRates[r] < 0 ? "is-negative" : "is-positive"}>{signed(dailyRates[r])}{tr("/d")}</small>
        </button>;
      })}
      <button type="button" onClick={() => navigation?.onNavigate("citizens")}>
        <PopulationIcon size={16} /><span>{tr("Citizens")}</span><strong>{city.population}</strong><small>{dailyRates.freePopulation} {tr("free")}</small>
      </button>
      <div><MoraleIcon size={16} /><span>{tr("Morale")}</span><strong className={dailyRates.effectiveMorale < 0 ? "is-negative" : ""}>{signed(dailyRates.effectiveMorale)}%</strong></div>
    </div>
    {lowReserves.length > 0 && <button type="button" className="mobile-city-warning" onClick={() => navigation?.onNavigate("economy")}><Coins size={16} /><span><b>{tr("Reserves running low")}</b><small>{tr(lowReserves.map(tr).join(" & "))} {tr("cover less than 3 days at current rates.")}</small></span><ChevronRight size={16} /></button>}
    {housing.settlers > 0 && <p className="mobile-city-notice"><House size={14} />{housing.settlers} {tr("citizens without housing · −")}{housing.penalty} {tr("morale")}</p>}
    {housing.unburied > 0 && <p className="mobile-city-notice">{housing.unburied} {tr("missing graves · −")}{housing.gravePenalty} {tr("morale")}</p>}
    {city.foodShortage > 0 && <p className="mobile-city-notice">{tr("Missed meals yesterday · −20 morale")}</p>}
    {city.gold < 0 && <p className="mobile-city-notice">{tr("Treasury deficit · −")}{debtPenalty(city.gold, city.debtDays)} {tr("morale")}</p>}
    {city.locked === 1 && <p className="mobile-city-notice">{tr("The DM has paused player-side changes.")}</p>}
    {city.weather && city.weather !== "clear" && <p className="mobile-city-notice">{tr("Weather ·")} {tr(({ rain: "Rain", snow: "Snow", storm: "Thunderstorm" })[city.weather])}</p>}
    {mapSettings.stormActive && <p className="mobile-city-notice">{tr("Storm active ·")} {tr(mapSettings.stormMessage || "production is affected")}</p>}
    <section className="mobile-buildings-section">
      <div className="mobile-buildings-title"><h2>{tr("Locations")}</h2>{onBuild && <button className="mobile-build-toggle" type="button" onClick={onBuild}><Hammer size={15}/>{tr.language==="pl"?"Buduj":"Build"}</button>}</div>
      <div className="mobile-building-filters" aria-label={tr("Filter locations")}>{filters.map((value) => <button type="button" key={value} aria-pressed={filter === value} onClick={() => setFilter(value)}>{tr(value)}</button>)}</div>
      <label className="mobile-building-search"><Search size={18} /><input type="search" aria-label={tr("Search locations")} placeholder={tr("Find a location…")} value={query} onChange={(event) => setQuery(event.target.value)} /></label>
      <p className="mobile-building-caption">{tr("Daily output after wages & morale. Tap a location for details.")}</p>
      <div className="mobile-building-list">
        {showPalisade && <button type="button" className="mobile-building-card" onClick={onPalisadeClick}>
          <span className="mobile-building-icon"><Shield size={22} /></span><span className="mobile-building-info"><strong>{tr("Palisade")}</strong><small>{palisadeBuilding && tr("Under construction · ")}{city.palisadeLevel === 0 ? tr("Ruined") : tr.format("Level {0} · {1}", city.palisadeLevel, tr(PALISADE_UPGRADES[city.palisadeLevel - 1].name))}{snapshot.gates && tr.format(" · {0}/4 guards", snapshot.gates.workers)}</small></span><ChevronRight size={18} />
        </button>}
        {rows.map((b) => {
          const concealed = mapSettings.concealedBuildings.includes(b.id);
          const capacity = BUILDING_BLUEPRINTS[b.id]?.[b.level as Level]?.workersMax ?? 0;
          const rates = calculateDailyRates([b], 0, 0, 0, dailyRates.effectiveMorale, 100, 0, city.materials);
          const hasOutput = [rates.gold, rates.materials, rates.food].some((n) => n !== 0);
          const vacancies = Math.max(0, capacity - b.workers);
          return <button type="button" key={b.id} className="mobile-building-card" onClick={() => onBuildingClick(b)}>
            <span className="mobile-building-icon">{b.upgradeEndDate && !concealed ? <Wrench size={22} /> : <Building2 size={22} />}</span>
            <span className="mobile-building-info"><strong>{concealed ? "???" : tr(b.id==="residential"?"Large house":b.name)}</strong>
              <small>{concealed ? tr("Unrevealed location") : tr(buildingStatusLabel(b, b.upgradeEndDate ? "Under construction · production paused" : LEVEL_LABEL[b.level as Level]))}</small>
              {!concealed && capacity > 0 && <span className="mobile-building-staff"><Users size={13} />{b.workers} / {capacity} {tr("workers")}{!b.upgradeEndDate && vacancies > 0 && <em>{vacancies} {tr("open")}</em>}</span>}
              {!concealed && !b.upgradeEndDate && hasOutput && <span className="mobile-building-output">{(["gold", "materials", "food"] as const).filter((r) => rates[r] !== 0).map((r) => {
                const Icon = r === "gold" ? GoldIcon : r === "materials" ? MaterialsIcon : FoodIcon;
                return <span key={r} className={rates[r] < 0 ? "is-negative" : ""}><Icon size={12} />{signed(rates[r])}</span>;
              })}<small>{tr("/ day")}</small></span>}
            </span><ChevronRight size={18} />
          </button>;
        })}
        {points.map((point) => (
          <button key={point.id} type="button" className="mobile-building-card mobile-poi" onClick={() => onPoiClick(point)}>
            <span className="mobile-building-icon"><MapPin size={22} aria-hidden /></span>
            <span className="mobile-building-info"><strong>{tr(point.name)}</strong><small>{tr("Point of interest")}</small></span>
            <ChevronRight size={18} />
          </button>
        ))}
        {rows.length === 0 && !showPalisade && points.length === 0 && <p className="mobile-city-empty">{tr("No matching locations. Try another filter or name.")}</p>}
      </div>
    </section>
  </main>;
}
