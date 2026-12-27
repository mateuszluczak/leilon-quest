"use client";
import { citizenLines } from "@/lib/citizen-voices";
import { forecast } from "@/lib/weather";
import MorningReport from "./MorningReport";
import { useTranslation } from "@/lib/i18n";
import { formatHarptosDate } from "@/lib/harptos";
import { PALISADE_PROJECT } from "@/lib/gates";

import { revealCity } from "@/components/auth/cityEntrance";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import CityLoader from "./CityLoader";
import CityMap from "./CityMap";
import { tierOf } from "@/lib/guild";
import BuildingModal from "./BuildingModal";
import BuildingsList from "./BuildingsList";
import PalisadeModal from "./PalisadeModal";

interface CityViewProps {
  assets:string[];
  initial: CitySnapshot;
  loadingLine: string;
}

export default function CityView({ initial, loadingLine, assets }: CityViewProps) {
  const tr = useTranslation();
  const [ready, setReady] = useState(false);
  const voices = useMemo(()=>citizenLines(assets),[assets]);
  const [sprites] = useState(()=>new Set(assets));
  const [scene] = useState(() => new AudioScene());
  const cityRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (cityRef.current) return revealCity(cityRef.current, () => setReady(true),assets,scene,initial.city.musicTrack);
  }, [assets,scene,initial.city.musicTrack]);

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
  const season = snapshot.city.seasonOverride ?? forecast(snapshot.city.currentDate).start;
  const weather = snapshot.city.weather;
  const [graphics, setGraphics] = useState<"Low" | "Medium" | "High">("High");
  const [immersive, setImmersive] = useState(true);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const saved = localStorage.getItem("leilon_graphics");
      if (saved === "Low" || saved === "Medium") setGraphics(saved);
      setImmersive(localStorage.getItem("leilon_map_mode") !== "classic");
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  const track = snapshot.city.musicTrack;
  const [overnight, setOvernight] = useState(false);
  const nightMode = overnight || (snapshot.mapSettings.nightMode ?? false);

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
    if (section !== activeSection) scene.interfaceSound?.(section);
    setActiveSection(section);
  }

  const walkerLines = useMemo(()=>({...voices,...snapshot.mapSettings.walkerLines}),[voices,snapshot.mapSettings.walkerLines]);
  return (
    <MobileNavigationProvider value={{ active: activeSection, onNavigate: navigate, mobile: isMobile }}>
    <MorningReport scene={scene} onNight={setOvernight} />
    <div ref={cityRef} className="city-view relative flex flex-col" onClickCapture={event => {
      if (event.target instanceof Element && event.target.closest("button.civic-filter[aria-pressed=false]")) {
        scene.interfaceSound?.("filter");
      }
    }}>
      {isMobile ? (
        <>
          <div aria-hidden className="pointer-events-none fixed inset-0 z-[100] bg-[#080b1b] transition-opacity duration-1000 motion-reduce:transition-none"
            style={{opacity:overnight ? .78 : 0}} />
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
            {!ready && <CityLoader line={loadingLine} />}
            <div inert={!ready} className="isolate flex flex-1 flex-col">
              <CityMap scene={scene} sprites={sprites}
                immersive={immersive} graphics={graphics}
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
                showWalkers={snapshot.city.showWalkers === 1}
                walkers={mapSettings.walkers}
                walkerProfiles={mapSettings.walkerProfiles}
                walkerCandidates={mapSettings.walkerCandidates}
                walkerLines={walkerLines}
                residential={mapSettings.residential}
                weather={weather} season={season}
                stormActive={mapSettings.stormActive}
                stormMessage={mapSettings.stormMessage}
                nightMode={nightMode}
              />
            </div>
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

      <button type="button" aria-label={tr("Settings")} title={tr("Settings")} onClick={() => { scene.interfaceSound?.("settings"); setSettingsOpen(true); }}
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
        {!isMobile && <fieldset>
          <legend>{tr("Graphics quality")}</legend>
          <div className="flex rounded border border-[#c8a84b]/40 p-0.5">
            {(["Low", "Medium", "High"] as const).map(level => (
              <button type="button" key={level} aria-pressed={graphics === level}
                onClick={() => {
                  setGraphics(level);
                  localStorage.setItem("leilon_graphics", level);
                }}
                className="flex-1 rounded-sm py-1 text-sm hover:bg-white/10 aria-pressed:bg-[#ead299] aria-pressed:text-[#24180e]">
                {tr(level)}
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


