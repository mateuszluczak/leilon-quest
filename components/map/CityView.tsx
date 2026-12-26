"use client";
import { useTranslation } from "@/lib/i18n";
import { formatHarptosDate } from "@/lib/harptos";
import { PALISADE_PROJECT } from "@/lib/gates";

import { revealCity } from "@/components/auth/cityEntrance";
import { useCallback, useEffect, useRef, useState } from "react";
import { useCityUpdate } from "@/lib/sseClient";
import { useIsMobile } from "@/lib/useMediaQuery";
import type { BuildingWithNpcs, CitySnapshot } from "@/lib/types";
import ResourceBar from "@/components/hud/ResourceBar";
import ActionBanners from "@/components/hud/ActionBanners";
import GazetteOverlay from "@/components/hud/GazetteOverlay";
import TechTreeOverlay from "@/components/hud/TechTreeOverlay";
import EconomyOverlay from "@/components/hud/EconomyOverlay";
import CitizensOverlay from "@/components/hud/CitizensOverlay";
import QuestBoardOverlay from "@/components/hud/QuestBoardOverlay";
import MobileNavigation, { MobileNavigationProvider, type MobileSection } from "@/components/hud/MobileNavigation";
import MobileTopBar from "@/components/hud/MobileTopBar";
import { Settings } from "lucide-react";
import { AudioScene } from "@/lib/city-audio";
import MusicPlayer from "@/components/hud/MusicPlayer";
import type { PointOfInterest } from "@/lib/points-of-interest";
import LocationModal from "./LocationModal";
import CityMap from "./CityMap";
import { tierOf } from "@/lib/guild";
import BuildingModal from "./BuildingModal";
import BuildingsList from "./BuildingsList";
import PalisadeModal from "./PalisadeModal";

interface CityViewProps {
  initial: CitySnapshot;
}

export default function CityView({ initial }: CityViewProps) {
  const tr = useTranslation();
  const cityRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (cityRef.current) return revealCity(cityRef.current);
  }, []);

  const [snapshot, setSnapshot] = useState<CitySnapshot>(initial);
  useEffect(() => {
    document.title = `Leilon - ${formatHarptosDate(snapshot.city.currentDate)}`;
  }, [snapshot.city.currentDate]);
  const [selectedBuilding, setSelectedBuilding] =
    useState<BuildingWithNpcs | null>(null);
  const [anchorRect, setAnchorRect] = useState<DOMRect | null>(null);
  const [activeSection, setActiveSection] = useState<MobileSection>("city");
  const [poi, setPoi] = useState<{ point: PointOfInterest; anchor?: DOMRect } | null>(null);
  const [palisadeAnchor, setPalisadeAnchor] = useState<DOMRect | null>(null);
  const [palisadeOpen, setPalisadeOpen] = useState(false);
  const isMobile = useIsMobile();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [immersive, setImmersive] = useState(true);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setImmersive(localStorage.getItem("leilon_map_mode") !== "classic"));
    return () => cancelAnimationFrame(frame);
  }, []);
  const [scene] = useState(() => new AudioScene());
  const track = snapshot.city.musicTrack;
  const nightMode = snapshot.mapSettings.nightMode ?? false;

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/city");
      if (res.ok) {
        const data: CitySnapshot = await res.json();
        setSnapshot(data);
        setSelectedBuilding((prev) =>
          prev ? (data.buildings.find((b) => b.id === prev.id) ?? null) : null
        );
        return true;
      }
    } catch {
      // A manual refresh reports the failure; SSE retries on the next event.
    }
    return false;
  }, []);

  useCityUpdate(refresh);

  const handleBuildingClick = useCallback(
    (building: BuildingWithNpcs, rect: DOMRect) => {
      if (selectedBuilding?.id === building.id) {
        setSelectedBuilding(null);
        setAnchorRect(null);
      } else {
        scene.openBuilding?.(snapshot.mapSettings.concealedBuildings.includes(building.id) ? "unknown" : building.id);
        setSelectedBuilding(building);
        setAnchorRect(rect);
      }
    },
    [selectedBuilding, scene, snapshot.mapSettings]
  );

  // Mobile: no anchor needed (modal is fullscreen)
  const handleMobileBuildingOpen = useCallback((building: BuildingWithNpcs) => {
    scene.openBuilding?.(snapshot.mapSettings.concealedBuildings.includes(building.id) ? "unknown" : building.id);
    setSelectedBuilding(building);
    setAnchorRect(null);
  }, [scene, snapshot.mapSettings]);

  const handleModalClose = useCallback(() => {
    setSelectedBuilding(null);
    setAnchorRect(null);
  }, []);

  const guild = snapshot.buildings.find(b => b.id === "builders_guild");
  const guildTier = tierOf(guild?.level);
  const mapSettings = snapshot.mapSettings ?? {
    hiddenBuildings: [] as string[],
    concealedBuildings: [] as string[],
  };

  const builders = guild && guildTier > 0 && !guild.upgradeEndDate && !mapSettings.hiddenBuildings.includes(guild.id)
    ? guild.effectiveWorkers ?? guild.workers : 0;
  const palisadeDue = snapshot.buildings.find(b => b.id === PALISADE_PROJECT)?.upgradeEndDate;

  function navigate(section: MobileSection) {
    setSelectedBuilding(null);
    setAnchorRect(null);
    setPalisadeAnchor(null);
    setPalisadeOpen(false);
    setPoi(null);
    setActiveSection(section);
  }

  return (
    <MobileNavigationProvider value={{ active: activeSection, onNavigate: navigate, mobile: isMobile }}>
    <div ref={cityRef} className="city-view relative flex flex-col">
      {isMobile ? (
        <>
          <MobileTopBar city={snapshot.city} onRefresh={refresh} />
          <BuildingsList
            snapshot={snapshot}
            onBuildingClick={handleMobileBuildingOpen}
            onPoiClick={(point) => setPoi({ point })}
            onPalisadeClick={() => { scene.openBuilding?.("palisade"); setPalisadeOpen(true); }}
          />
          {activeSection === "city" && <MobileNavigation />}
        </>
      ) : (
        <>
          <ResourceBar
            city={snapshot.city}
            dailyRates={snapshot.dailyRates}
            housing={snapshot.housing}
            population={snapshot.population}
            stormActive={snapshot.mapSettings.stormActive}
          />

          <ActionBanners
            onGazetteOpen={() => navigate("gazette")}
            onCitizensOpen={() => navigate("citizens")}
            onQuestsOpen={() => navigate("quests")}
            onTechOpen={() => navigate("tech")}
            onEconomyOpen={() => navigate("economy")}
          />

          <div className="relative flex flex-col flex-1 overflow-hidden">
            <CityMap scene={scene}
              immersive={immersive}
              buildings={snapshot.buildings.filter(b => b.id !== PALISADE_PROJECT)}
              palisadeBuilding={!!palisadeDue}
              palisadeLevel={snapshot.city.palisadeLevel}
              palisadeMapX={snapshot.city.palisadeMapX}
              palisadeMapY={snapshot.city.palisadeMapY}
              selectedPoiId={poi?.point.id ?? null}
              selectedBuildingId={palisadeOpen || palisadeAnchor ? "palisade" : selectedBuilding?.id ?? null}
              onBuildingClick={handleBuildingClick}
              onPoiClick={(point, anchor) => setPoi({ point, anchor })}
              onPalisadeClick={rect => { scene.openBuilding?.("palisade"); setPalisadeAnchor(rect); }}
              hiddenBuildings={mapSettings.hiddenBuildings}
              concealedBuildings={mapSettings.concealedBuildings}
              walkers={mapSettings.walkers}
              walkerProfiles={mapSettings.walkerProfiles}
              walkerCandidates={mapSettings.walkerCandidates}
              walkerLines={mapSettings.walkerLines}
              residential={mapSettings.residential}
              weather={snapshot.city.weather}
              stormActive={mapSettings.stormActive}
              stormMessage={mapSettings.stormMessage}
              nightMode={nightMode}
            />
          </div>
        </>
      )}

      {activeSection === "gazette" && (
        <GazetteOverlay cityDate={snapshot.city.currentDate} onClose={() => navigate("city")} />
      )}

      {activeSection === "citizens" && (
        <CitizensOverlay
          onClose={() => navigate("city")}
        />
      )}

      {activeSection === "tech" && <TechTreeOverlay snapshot={snapshot} onClose={() => navigate("city")} />}

      {activeSection === "economy" && <EconomyOverlay onClose={() => navigate("city")} />}

      {activeSection === "quests" && (
        <QuestBoardOverlay cityDate={snapshot.city.currentDate} onClose={() => navigate("city")} />
      )}

      {poi && (
        <LocationModal title={tr(poi.point.name)}
          description={tr(poi.point.description)} anchorRect={poi.anchor} onClose={() => setPoi(null)} />
      )}

      {(palisadeAnchor || palisadeOpen) && (
        <PalisadeModal
          guildTier={guildTier}
          builders={builders} due={palisadeDue} cityDate={snapshot.city.currentDate}
          gates={snapshot.gates}
          freeWorkers={snapshot.dailyRates.freePopulation}
          locked={snapshot.city.locked === 1}
          level={snapshot.city.palisadeLevel}
          anchorRect={palisadeAnchor}
          onClose={() => { setPalisadeAnchor(null); setPalisadeOpen(false); }}
        />
      )}

      <button type="button" aria-label={tr("Settings")} title={tr("Settings")} onClick={() => setSettingsOpen(true)}
        className={`fixed z-20 grid place-items-center rounded border border-stone-700/60 bg-stone-950/85 text-stone-300 hover:bg-stone-800 hover:text-white ${isMobile ? "right-[68px] top-[calc(12px+env(safe-area-inset-top))] size-10" : "bottom-[5.5rem] left-4 size-8"}`}>
        <Settings size={17} />
      </button>
      <MusicPlayer scene={scene} night={nightMode} track={track ?? null} settingsOpen={settingsOpen} onClose={() => setSettingsOpen(false)}>
        {!isMobile && <fieldset>
          <legend>{tr("Map mode")}</legend>
          <div className="flex rounded border border-[#c8a84b]/40 p-0.5">
            {["Classic", "Immersive"].map(mode => (
              <button type="button" key={mode} aria-pressed={immersive === (mode === "Immersive")}
                onClick={() => {
                  setImmersive(mode === "Immersive");
                  localStorage.setItem("leilon_map_mode", mode.toLowerCase());
                }}
                className="flex-1 rounded-sm py-1 text-sm hover:bg-white/10 aria-pressed:bg-[#ead299] aria-pressed:text-[#24180e]">
                {tr(mode)}
              </button>
            ))}
          </div>
        </fieldset>}
      </MusicPlayer>

      {selectedBuilding && (isMobile || anchorRect) && (
        <BuildingModal
          guildTier={guildTier}
          building={selectedBuilding}
          availableMaterials={snapshot.city.materials}
          present={snapshot.housing.present}
          lastPatrol={snapshot.city.lastPatrol}
          gateGuards={snapshot.gates?.workers}
          palisadeLevel={snapshot.city.palisadeLevel}
          population={snapshot.population}
          buildersCount={builders}
          freeWorkers={snapshot.dailyRates.freePopulation}
          cityDate={snapshot.city.currentDate}
          constructionName={snapshot.buildings.find((b) => b.upgradeEndDate)?.name ?? null}
          locked={snapshot.city.locked === 1}
          onClose={handleModalClose}
          anchorRect={anchorRect}
          concealed={mapSettings.concealedBuildings.includes(selectedBuilding.id)}
        />
      )}
    </div>
    </MobileNavigationProvider>
  );
}


