"use client";
import "./map-controls.css";
import { configureMapFrames } from "./mapFrames";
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
import GazetteFeed from "@/components/hud/GazetteFeed";
import TechTreeOverlay from "@/components/hud/TechTreeOverlay";
import EconomyOverlay from "@/components/hud/EconomyOverlay";
import CitizensOverlay from "@/components/hud/CitizensOverlay";
import QuestBoardOverlay from "@/components/hud/QuestBoardOverlay";
import { ParchmentAudio } from "@/components/hud/Parchment";
import MobileNavigation, { MobileNavigationProvider, type LocateCitizen, type MobileSection } from "@/components/hud/MobileNavigation";
import MobileTopBar from "@/components/hud/MobileTopBar";
import { BuildShortcut, PlotPanel, UpgradeAction } from "./Plots";
import { useBuildSandbox } from "./useBuildSandbox";
import { strategicId,constructionCapacity, constructionLimit, plotById, plotLevel, readLand, type Design } from "@/lib/plots";
import { Eye, EyeOff, Maximize, Minimize, Settings } from "lucide-react";
import { AudioScene } from "@/lib/city-audio";
import { useMapSettings } from "../hud/PlayerSettings";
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
  preview:boolean;
  assets:string[];
  initial: CitySnapshot;
  loadingLine: string;
}

export default function CityView({ preview, initial, loadingLine, assets }: CityViewProps) {
  const tr = useTranslation();
  const [ready, setReady] = useState(false);
  const voices = useMemo(()=>citizenLines(assets),[assets]);
  const [sprites] = useState(()=>new Set(assets));
  const [scene] = useState(() => new AudioScene());
  const siteLocator = useRef<((id: string) => DOMRect | null) | null>(null);
  const locator = useRef<LocateCitizen | null>(null);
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
  useEffect(() => {
    if (location.hash === "#gazette") {
      requestAnimationFrame(() => setActiveSection("gazette"));
      history.replaceState(history.state, "", location.pathname + location.search);
    }
    const show = (event: MessageEvent) => {
      if (event.data==="open-gazette") setActiveSection("gazette");
    };
    navigator.serviceWorker?.addEventListener("message",show);
    return () => navigator.serviceWorker?.removeEventListener("message",show);
  }, []);
  const [poi, setPoi] = useState<{ point: PointOfInterest; anchor?: DOMRect } | null>(null);
  const [palisadeAnchor, setPalisadeAnchor] = useState<DOMRect | null>(null);
  const [palisadeOpen, setPalisadeOpen] = useState(false);
  const isMobile = useIsMobile();
  // Wait for the first media query result before allocating desktop map layers.
  const [layoutReady, setLayoutReady] = useState(false);
  useEffect(() => { setLayoutReady(true); }, []);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const season = snapshot.city.seasonOverride ?? forecast(snapshot.city.currentDate).start;
  const weather = snapshot.city.weather;
  const {graphics, scroll} = useMapSettings();
  const [buildingMode, setBuildingMode]=useState(false);
  const [plot,choose]=useState("");
  const [{design,variant},selectDesign]=useState<{design:Design;variant?:string}>({design:"house"});
  const setDesign=useCallback((design:Design,variant?:string)=>selectDesign({design,variant}),[]);
  const directory=useRef({query:"",top:0});
  const [filter,setFilter]=useState("all");
  const sandbox=useBuildSandbox(snapshot,preview);
  const map=sandbox.map;
  const land=useMemo(()=>readLand(map.city.plotState),[map.city.plotState]);
  const placementBlocked = filter==="empty" && !sandbox.active &&
    constructionLimit(constructionCapacity(map.city,map.buildings,land), !!strategicId(design)&&design!=="residential");
  useEffect(() => {
    if (placementBlocked) { choose(""); setFilter("all"); }
  }, [placementBlocked]);
  const inspectLot=useCallback((id:string,rect?:DOMRect)=>{
    setAnchorRect(rect??null);
    setSelectedBuilding(null);setPoi(null);setPalisadeAnchor(null);setPalisadeOpen(false);
    setFilter("all");setDesign("house");choose(id);
    const lot = plotById.get(id);
    scene.openBuilding?.(lot && plotLevel(lot, land) < 0 ? "ruins" : "residential");
  },[scene, land]);
  const parcels=useMemo(()=>({directory,land,inspectLot,sandbox:sandbox.active,open:buildingMode,selected:plot,choose,filter,design,variant,setDesign}),[land,inspectLot,sandbox.active,buildingMode,plot,filter,design,variant,setDesign]);
  function closePlots(){directory.current={query:"",top:0};setBuildingMode(false);setDesign("house");choose("");setFilter("all")}
  useEffect(()=>{
    if(!buildingMode||plot||selectedBuilding||palisadeAnchor)return;
    const escape=(e:KeyboardEvent)=>{if(e.key==="Escape")closePlots()};
    window.addEventListener("keydown",escape);
    return ()=>window.removeEventListener("keydown",escape);
  },[buildingMode,plot,selectedBuilding,palisadeAnchor]);
  const [clean, setClean] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [canFullscreen, setCanFullscreen] = useState(false);
  useEffect(() => {
    const sync = () => setFullscreen(!!document.fullscreenElement);
    const restore = (e: KeyboardEvent) => { if (e.key === "Escape") setClean(false); };
    const frame = requestAnimationFrame(() => {setCanFullscreen(!!document.fullscreenEnabled);sync()});
    document.addEventListener("fullscreenchange", sync);
    document.addEventListener("keydown", restore);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("fullscreenchange", sync);
      document.removeEventListener("keydown", restore);
    };
  }, []);
  const visibilityLabel = tr(clean ? "Show interface" : "Hide interface");
  const screenLabel = tr(fullscreen ? "Exit fullscreen" : "Fullscreen");
  const covered = activeSection !== "city" || settingsOpen || !ready;
  useEffect(() => {
    configureMapFrames(covered, graphics === "Low");
    return () => configureMapFrames(false, false);
  }, [covered, graphics]);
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

  const playEntrance = useCallback((building: BuildingWithNpcs) => {
    const hidden = snapshot.mapSettings.concealedBuildings.includes(building.id);
    scene.openBuilding?.(hidden ? "unknown" : building.level === "ruined" ? "ruins" : building.id);
  }, [scene, snapshot.mapSettings]);

  const handleBuildingClick = useCallback(
    (building: BuildingWithNpcs, rect: DOMRect) => {
      if (selectedBuilding?.id === building.id) {
        setSelectedBuilding(null);
        setAnchorRect(null);
      } else {
        playEntrance(building);
        setSelectedBuilding(building);
        setAnchorRect(rect);
      }
    },
    [selectedBuilding, playEntrance]
  );

  // Mobile: no anchor needed (modal is fullscreen)
  const handleMobileBuildingOpen = useCallback((building: BuildingWithNpcs) => {
    playEntrance(building);
    setSelectedBuilding(building);
    setAnchorRect(null);
  }, [playEntrance]);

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
    closePlots();
    setSelectedBuilding(null);
    setAnchorRect(null);
    setPalisadeAnchor(null);
    setPalisadeOpen(false);
    setPoi(null);
    if (section==="city" && section !== activeSection) scene.interfaceSound?.(section);
    setActiveSection(section);
  }

  const locateCitizen: LocateCitizen = (person, notable) => {
    if (!locator.current?.(person, notable)) return false;
    navigate("city");
    return true;
  };

  const enterBuildMode = () => setBuildingMode(true);
  const plotPanel = (buildingMode||plot) && !selectedBuilding && !palisadeAnchor && !palisadeOpen && <PlotPanel assets={sprites} enter={enterBuildMode} buildingMode={buildingMode} anchorRect={anchorRect} mobile={isMobile} openBuilding={handleMobileBuildingOpen} openWall={()=>setPalisadeOpen(true)} key={isMobile&&filter==="empty"?"placement":plot} view={parcels} snapshot={map} sandbox={sandbox}
    refresh={refresh} close={plot && filter!=="empty"?()=>choose(""):closePlots} filterBy={v=>{setFilter(v);choose("")}}/>;
  const walkerLines = useMemo(()=>({...voices,...snapshot.mapSettings.walkerLines}),[voices,snapshot.mapSettings.walkerLines]);
  return (
    <MobileNavigationProvider value={{ active: activeSection, locateCitizen: isMobile ? undefined : locateCitizen, onNavigate: navigate, mobile: isMobile }}>
    <ParchmentAudio.Provider value={scene}>
    <MorningReport scene={scene} onNight={setOvernight} />
    <div data-clean={clean && !isMobile || undefined} data-scroll={scroll && !isMobile || undefined} ref={cityRef} className="city-view relative flex flex-col" onClickCapture={event => {
      if (event.target instanceof Element && event.target.closest("button.civic-filter[aria-pressed=false]")) {
        scene.parchment?.();
      }
    }}>
      {isMobile ? (
        <>
          <div aria-hidden className="pointer-events-none fixed inset-0 z-[100] bg-[#080b1b] transition-opacity duration-1000 motion-reduce:transition-none"
            style={{opacity:overnight ? .78 : 0}} />
          <MobileTopBar city={snapshot.city} onRefresh={refresh} />
          {plotPanel && <div className="mobile-plot-backdrop" onClick={e=>{if(e.target===e.currentTarget)closePlots()}}>
            {plotPanel}
          </div>}
          <BuildingsList
            onBuild={()=>{navigate("city");setBuildingMode(true)}}
            snapshot={snapshot}
            onBuildingClick={handleMobileBuildingOpen}
            onPoiClick={(point) => setPoi({ point })}
            onPalisadeClick={() => { scene.openBuilding?.("palisade"); setPalisadeOpen(true); }}
          />
          {activeSection === "city" && <MobileNavigation />}
        </>
      ) : (
        <>
          {!clean && <ResourceBar
            city={snapshot.city}
            dailyRates={snapshot.dailyRates}
            housing={map.housing}
            population={snapshot.population}
            stormActive={snapshot.mapSettings.stormActive}
          />}

          {!clean && <ActionBanners building={buildingMode} onBuild={()=>{navigate("city");setBuildingMode(!buildingMode)}}
            onCitizensOpen={() => navigate("citizens")}
            onQuestsOpen={() => navigate("quests")}
            onTechOpen={() => navigate("tech")}
            onEconomyOpen={() => navigate("economy")}
          />}

          <div className="relative flex flex-col flex-1 overflow-hidden">
            {!ready && <CityLoader line={loadingLine} />}
            <div data-map-paused={covered || undefined} inert={!ready} className="isolate flex flex-1 flex-col">
              {layoutReady && <CityMap parcels={parcels} siteLocator={siteLocator} locator={locator} scene={scene} sprites={sprites}
                graphics={graphics}
                buildings={map.buildings.filter(b => b.id !== PALISADE_PROJECT)}
                gateGuards={snapshot.gates?.workers}
                palisadeBuilding={!!palisadeDue}
                palisadeLevel={snapshot.city.palisadeLevel}
                palisadeMapX={snapshot.city.palisadeMapX}
                palisadeMapY={snapshot.city.palisadeMapY}
                selectedPoiId={poi?.point.id ?? null}
                selectedBuildingId={palisadeOpen || palisadeAnchor ? "palisade" : selectedBuilding?.id ?? null}
                onBuildingClick={handleBuildingClick}
                onPoiClick={(point, anchor) => setPoi({ point, anchor })}
                onPalisadeClick={rect => { scene.openBuilding?.("palisade"); setPalisadeAnchor(rect); }}
                hiddenBuildings={map.mapSettings.hiddenBuildings}
                concealedBuildings={mapSettings.concealedBuildings}
                showWalkers={snapshot.city.showWalkers === 1}
                walkers={mapSettings.walkers}
                walkerProfiles={mapSettings.walkerProfiles}
                walkerCandidates={mapSettings.walkerCandidates}
                walkerLines={walkerLines}
                unburied={map.housing.unburied} settlers={map.housing.settlers} residential={mapSettings.residential}
                weather={weather} season={season}
                stormActive={mapSettings.stormActive}
                stormMessage={mapSettings.stormMessage}
                nightMode={nightMode}
              />}
              {ready && plotPanel}
              {sandbox.active&&!clean&&<div className="sandbox-return">
                <strong>Sandbox</strong>
                <button disabled={!sandbox.steps} onClick={()=>{closePlots();sandbox.undo()}}>{tr.language==="pl"?"Cofnij":"Undo"}</button>
                <button disabled={!sandbox.steps} onClick={()=>{closePlots();sandbox.reset()}}>{tr.language==="pl"?"Przywróć mapę":"Restore map"}</button>
              </div>}
              {ready && !clean && !buildingMode && !plot && !sandbox.active && <GazetteFeed cityDate={snapshot.city.currentDate} onOpen={() => navigate("gazette")} />}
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

      {activeSection === "tech" && <TechTreeOverlay snapshot={map} onClose={() => navigate("city")}
        onLocate={isMobile ? undefined : id => {
          const rect = siteLocator.current?.(id);
          if (!rect) return;
          navigate("city");
          if (id === "palisade") setPalisadeAnchor(rect);
          else {
            const site = map.buildings.find(b => b.id === id);
            if (site) handleBuildingClick(site, rect);
          }
        }} />}

      {activeSection === "economy" && <EconomyOverlay onClose={() => navigate("city")} />}

      {activeSection === "quests" && (
        <QuestBoardOverlay cityDate={snapshot.city.currentDate} onClose={() => navigate("city")} />
      )}

      {poi && (
        <LocationModal title={tr(poi.point.name)}
          description={tr(poi.point.description)} anchorRect={poi.anchor} onClose={() => setPoi(null)} />
      )}

      {(palisadeAnchor || palisadeOpen) && (
        <PalisadeModal buildingMode={buildingMode}
          upgradeAction={!buildingMode ? <BuildShortcut enter={enterBuildMode} working={!!palisadeDue}/> : !sandbox.active&&<UpgradeAction snapshot={snapshot} id="palisade" refresh={refresh} close={()=>{setPalisadeAnchor(null);setPalisadeOpen(false)}}/>}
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

      {!isMobile && clean && <div className="map-tools restore">
        <button type="button" aria-label={visibilityLabel} title={visibilityLabel} onClick={()=>setClean(false)}><Eye size={17}/></button>
      </div>}
      {(isMobile || (!clean && !(plotPanel && filter==="all" && !plot))) && <button type="button" aria-label={tr("Settings")} title={tr("Settings")} onClick={() => { setSettingsOpen(true); }}
        className={`fixed z-20 grid place-items-center rounded border border-stone-700/60 bg-stone-950/85 text-stone-300 hover:bg-stone-800 hover:text-white ${isMobile ? "right-[68px] top-[calc(12px+env(safe-area-inset-top))] size-10" : "bottom-4 left-4 size-8"}`}>
        <Settings size={17} />
      </button>}
      <MusicPlayer displayControls={<>
        {canFullscreen && <button type="button" aria-pressed={fullscreen}
          className="flex items-center justify-center gap-2 rounded border border-[#88612266] text-sm"
          onClick={async()=>{
            try {
              if(document.fullscreenElement)await document.exitFullscreen();
              else await document.documentElement.requestFullscreen();
            } catch {window.alert(tr("Fullscreen unavailable"))}
          }}>{fullscreen?<Minimize size={16}/>:<Maximize size={16}/>}{screenLabel}</button>}
        <button type="button" aria-pressed={clean} className="flex items-center justify-center gap-2 rounded border border-[#88612266] text-sm"
          onClick={()=>{setSettingsOpen(false);closePlots();setClean(true)}}>
          <EyeOff size={16}/>{tr.language==="pl"?"Tryb kinowy":"Cinema mode"}
        </button>
      </>} scene={scene} night={nightMode} track={track ?? null} settingsOpen={settingsOpen} onClose={() => setSettingsOpen(false)} />

      {selectedBuilding && (isMobile || anchorRect) && (
        <BuildingModal buildingMode={buildingMode}
          upgradeAction={!buildingMode ? <BuildShortcut enter={enterBuildMode} working={!!selectedBuilding.upgradeEndDate}/> : !sandbox.active&&<UpgradeAction snapshot={snapshot} id={selectedBuilding.id} refresh={refresh} close={handleModalClose}/>}
          sandboxUpgrade={sandbox.active?()=>{sandbox.change(selectedBuilding.id);handleModalClose()}:undefined}
          guildTier={guildTier}
          building={selectedBuilding}
          availableFood={snapshot.city.food} availableMaterials={snapshot.city.materials}
          settlers={map.housing.settlers} present={map.housing.present}
          lastPatrol={snapshot.city.lastPatrol}
          gateGuards={snapshot.gates?.workers}
          palisadeLevel={snapshot.city.palisadeLevel}
          population={snapshot.population}
          buildersCount={builders}
          freeWorkers={snapshot.dailyRates.freePopulation}
          cityDate={snapshot.city.currentDate}
          constructionName={snapshot.buildings.find((b) => b.upgradeEndDate)?.name ?? (land.project ? "Housing" : null)}
          locked={snapshot.city.locked === 1}
          onClose={handleModalClose}
          anchorRect={anchorRect}
          concealed={mapSettings.concealedBuildings.includes(selectedBuilding.id)}
        />
      )}
    </div>
    </ParchmentAudio.Provider>
    </MobileNavigationProvider>
  );
}


