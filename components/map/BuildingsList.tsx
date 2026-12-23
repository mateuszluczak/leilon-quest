"use client";
import { PALISADE_PROJECT } from "@/lib/gates";

import header from "@/components/hud/CityHeader.module.css";
import { useState } from "react";
import { Building2, ChevronRight, Coins, Hammer, Heart, House, MapPin, Search, Shield, Users, Wheat, Wrench } from "lucide-react";
import type { BuildingWithNpcs, CitySnapshot } from "@/lib/types";
import { POINTS_OF_INTEREST, type PointOfInterest } from "@/lib/points-of-interest";
import { PALISADE_UPGRADES, LEVEL_LABEL, BUILDING_BLUEPRINTS, buildingStatusLabel, type Level } from "@/lib/game-data";
import { calculateDailyRates, debtPenalty } from "@/lib/resources";
import { useMobileNavigation } from "@/components/hud/MobileNavigation";

const fmt = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 1 });
const signed = (n: number) => `${n > 0 ? "+" : ""}${fmt(n)}`;
const filters = ["All", "Production", "Workplaces", "Building", "Ruined"] as const;
type Filter = typeof filters[number];

export default function BuildingsList({ snapshot, onBuildingClick, onPoiClick, onPalisadeClick }: {
  snapshot: CitySnapshot;
  onBuildingClick: (building: BuildingWithNpcs) => void;
  onPoiClick: (point: PointOfInterest) => void;
  onPalisadeClick?: () => void;
}) {
  const { city, buildings, dailyRates, housing, mapSettings } = snapshot;
  const navigation = useMobileNavigation();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("All");
  const palisadeBuilding = buildings.some(b => b.id === PALISADE_PROJECT && b.upgradeEndDate);
  const visible = buildings.filter((b) => b.id !== PALISADE_PROJECT && !mapSettings.hiddenBuildings.includes(b.id));
  const rows = visible.filter((b) => {
    const concealed = mapSettings.concealedBuildings.includes(b.id);
    if (!(concealed ? "???" : b.name).toLowerCase().includes(query.trim().toLowerCase())) return false;
    if (filter === "All") return true;
    if (concealed) return false;
    const stats = BUILDING_BLUEPRINTS[b.id]?.[b.level as Level];
    if (filter === "Ruined") return b.level === "ruined";
    if (filter === "Building") return !!b.upgradeEndDate;
    if (filter === "Workplaces") return (stats?.workersMax ?? 0) > 0;
    return (stats?.goldPerWorker ?? 0) > 0 || b.goldPerDay > 0 || b.matsPerDay > 0 || b.foodPerDay > 0 || (stats?.matsPerWorker ?? 0) > 0 || (stats?.foodPerWorker ?? 0) > 0;
  });
  const points = POINTS_OF_INTEREST.filter((point) =>
    filter === "All" && point.name.toLowerCase().includes(query.trim().toLowerCase()));
  const showPalisade = ((filter === "Building" && palisadeBuilding) || filter === "All" || (filter === "Ruined" && city.palisadeLevel === 0) || (filter === "Workplaces" && !!snapshot.gates)) && (snapshot.gates?.name ?? "Palisade").toLowerCase().includes(query.trim().toLowerCase());
  const lowReserves = (["gold", "food"] as const).filter((r) => dailyRates[r] < 0 && city[r] / -dailyRates[r] < 3);
  return <main className="mobile-city-body">
    <div className={header.resources}>
      {(["gold", "materials", "food"] as const).map((r) => {
        const Icon = r === "gold" ? Coins : r === "materials" ? Hammer : Wheat;
        return <button type="button" key={r} onClick={() => navigation?.onNavigate("economy")} aria-label={`${r}: ${fmt(city[r])}, ${signed(dailyRates[r])} per day. Open Economy`}>
          <Icon size={16} /><span>{r === "materials" ? "Mats" : r}</span><strong>{fmt(city[r])}</strong>
          <small className={dailyRates[r] < 0 ? "is-negative" : "is-positive"}>{signed(dailyRates[r])}/d</small>
        </button>;
      })}
      <button type="button" onClick={() => navigation?.onNavigate("citizens")}>
        <Users size={16} /><span>Citizens</span><strong>{city.population}</strong><small>{dailyRates.freePopulation} free</small>
      </button>
      <div><House size={16} /><span>Homes</span><strong>{housing.capacity}</strong></div>
      <div><Heart size={16} /><span>Morale</span><strong className={dailyRates.effectiveMorale < 0 ? "is-negative" : ""}>{signed(dailyRates.effectiveMorale)}%</strong></div>
    </div>
    {lowReserves.length > 0 && <button type="button" className="mobile-city-warning" onClick={() => navigation?.onNavigate("economy")}><Coins size={16} /><span><b>Reserves running low</b><small>{lowReserves.join(" & ")} cover less than 3 days at current rates.</small></span><ChevronRight size={16} /></button>}
    {housing.settlers > 0 && <p className="mobile-city-notice"><House size={14} />{housing.settlers} citizens without housing · −{housing.penalty} morale</p>}
    {housing.unburied > 0 && <p className="mobile-city-notice">{housing.unburied} missing graves · −{housing.gravePenalty} morale</p>}
    {city.foodShortage > 0 && <p className="mobile-city-notice">Missed meals yesterday · −20 morale</p>}
    {city.gold < 0 && <p className="mobile-city-notice">Treasury deficit · −{debtPenalty(city.gold, city.debtDays)} morale</p>}
    {city.locked === 1 && <p className="mobile-city-notice">The DM has paused player-side changes.</p>}
    {city.weather && city.weather !== "clear" && <p className="mobile-city-notice">Weather · {({ rain: "Rain", snow: "Snow", storm: "Thunderstorm" })[city.weather]}</p>}
    {mapSettings.stormActive && <p className="mobile-city-notice">Storm active · {mapSettings.stormMessage || "production is affected"}</p>}
    <section className="mobile-buildings-section">
      <div className="mobile-buildings-title"><h2>Locations</h2><span>{visible.length + 1 + POINTS_OF_INTEREST.length} locations</span></div>
      <label className="mobile-building-search"><Search size={18} /><input type="search" aria-label="Search locations" placeholder="Find a location…" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
      <div className="mobile-building-filters" aria-label="Filter locations">{filters.map((value) => <button type="button" key={value} aria-pressed={filter === value} onClick={() => setFilter(value)}>{value}</button>)}</div>
      <p className="mobile-building-caption">Daily output after wages & morale. Tap a location for details.</p>
      <div className="mobile-building-list">
        {showPalisade && <button type="button" className="mobile-building-card" onClick={onPalisadeClick}>
          <span className="mobile-building-icon"><Shield size={22} /></span><span className="mobile-building-info"><strong>Palisade</strong><small>{palisadeBuilding && "Under construction · "}{city.palisadeLevel === 0 ? "Ruined" : `Level ${city.palisadeLevel} · ${PALISADE_UPGRADES[city.palisadeLevel - 1].name}`}{snapshot.gates && ` · ${snapshot.gates.workers}/4 guards`}</small></span><ChevronRight size={18} />
        </button>}
        {rows.map((b) => {
          const concealed = mapSettings.concealedBuildings.includes(b.id);
          const capacity = BUILDING_BLUEPRINTS[b.id]?.[b.level as Level]?.workersMax ?? 0;
          const rates = calculateDailyRates([b], 0, 0, 0, dailyRates.effectiveMorale, 100, 0, city.materials);
          const hasOutput = [rates.gold, rates.materials, rates.food].some((n) => n !== 0);
          const vacancies = Math.max(0, capacity - b.workers);
          return <button type="button" key={b.id} className="mobile-building-card" onClick={() => onBuildingClick(b)}>
            <span className="mobile-building-icon">{b.upgradeEndDate && !concealed ? <Wrench size={22} /> : <Building2 size={22} />}</span>
            <span className="mobile-building-info"><strong>{concealed ? "???" : b.name}</strong>
              <small>{concealed ? "Unrevealed location" : buildingStatusLabel(b, b.upgradeEndDate ? "Under construction · production paused" : LEVEL_LABEL[b.level as Level])}</small>
              {!concealed && capacity > 0 && <span className="mobile-building-staff"><Users size={13} />{b.workers} / {capacity} workers{!b.upgradeEndDate && vacancies > 0 && <em>{vacancies} open</em>}</span>}
              {!concealed && !b.upgradeEndDate && hasOutput && <span className="mobile-building-output">{(["gold", "materials", "food"] as const).filter((r) => rates[r] !== 0).map((r) => {
                const Icon = r === "gold" ? Coins : r === "materials" ? Hammer : Wheat;
                return <span key={r} className={rates[r] < 0 ? "is-negative" : ""}><Icon size={12} />{signed(rates[r])}</span>;
              })}<small>/ day</small></span>}
            </span><ChevronRight size={18} />
          </button>;
        })}
        {points.map((point) => (
          <button key={point.id} type="button" className="mobile-building-card mobile-poi" onClick={() => onPoiClick(point)}>
            <span className="mobile-building-icon"><MapPin size={22} aria-hidden /></span>
            <span className="mobile-building-info"><strong>{point.name}</strong><small>Point of interest</small></span>
            <ChevronRight size={18} />
          </button>
        ))}
        {rows.length === 0 && !showPalisade && points.length === 0 && <p className="mobile-city-empty">No matching locations. Try another filter or name.</p>}
      </div>
    </section>
  </main>;
}
