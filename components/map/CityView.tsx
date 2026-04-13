"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const NIGHT_MODE_KEY = "leilon_night_mode";
import type { BuildingWithNpcs, CitySnapshot } from "@/lib/types";
import ResourceBar from "@/components/hud/ResourceBar";
import ActionBanners from "@/components/hud/ActionBanners";
import GazetteOverlay from "@/components/hud/GazetteOverlay";
import CitizensOverlay from "@/components/hud/CitizensOverlay";
import QuestBoardOverlay from "@/components/hud/QuestBoardOverlay";
import CityMap from "./CityMap";
import BuildingModal from "./BuildingModal";

interface CityViewProps {
  initial: CitySnapshot;
}

export default function CityView({ initial }: CityViewProps) {
  const [snapshot, setSnapshot] = useState<CitySnapshot>(initial);
  const [selectedBuilding, setSelectedBuilding] =
    useState<BuildingWithNpcs | null>(null);
  const [anchorRect, setAnchorRect] = useState<DOMRect | null>(null);
  const [gazetteOpen, setGazetteOpen] = useState(false);
  const [citizensOpen, setCitizensOpen] = useState(false);
  const [questsOpen, setQuestsOpen] = useState(false);
  const [nightMode, setNightMode] = useState(false);
  const retryRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setNightMode(localStorage.getItem(NIGHT_MODE_KEY) === "1");
    const handler = (e: StorageEvent) => {
      if (e.key === NIGHT_MODE_KEY) setNightMode(e.newValue === "1");
    };
    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/city");
      if (res.ok) {
        const data: CitySnapshot = await res.json();
        setSnapshot(data);
        setSelectedBuilding((prev) =>
          prev ? (data.buildings.find((b) => b.id === prev.id) ?? null) : null
        );
      }
    } catch {
      // Silently ignore — retry via SSE reconnect
    }
  }, []);

  useEffect(() => {
    let es: EventSource;

    function connect() {
      es = new EventSource("/api/events");
      es.addEventListener("city-update", () => refresh());
      es.onerror = () => {
        es.close();
        retryRef.current = setTimeout(connect, 5_000);
      };
    }

    connect();

    return () => {
      es?.close();
      if (retryRef.current) clearTimeout(retryRef.current);
    };
  }, [refresh]);

  const handleBuildingClick = useCallback(
    (building: BuildingWithNpcs, rect: DOMRect) => {
      if (selectedBuilding?.id === building.id) {
        setSelectedBuilding(null);
        setAnchorRect(null);
      } else {
        setSelectedBuilding(building);
        setAnchorRect(rect);
      }
    },
    [selectedBuilding]
  );

  const handleModalClose = useCallback(() => {
    setSelectedBuilding(null);
    setAnchorRect(null);
  }, []);

  const mapSettings = snapshot.mapSettings ?? {
    hiddenBuildings: [] as string[],
    concealedBuildings: [] as string[],
  };

  return (
    <div className="relative flex h-screen flex-col">
      <ResourceBar
        city={snapshot.city}
        dailyRates={snapshot.dailyRates}
        housing={snapshot.housing}
        population={snapshot.population}
        stormActive={snapshot.mapSettings.stormActive}
      />

      <ActionBanners
        onGazetteOpen={() => setGazetteOpen(true)}
        onCitizensOpen={() => setCitizensOpen(true)}
        onQuestsOpen={() => setQuestsOpen(true)}
      />

      <div className="relative flex flex-col flex-1 overflow-hidden">
        <CityMap
          buildings={snapshot.buildings}
          palisadeLevel={snapshot.city.palisadeLevel}
          selectedBuildingId={selectedBuilding?.id ?? null}
          onBuildingClick={handleBuildingClick}
          hiddenBuildings={mapSettings.hiddenBuildings}
          concealedBuildings={mapSettings.concealedBuildings}
          stormActive={mapSettings.stormActive}
          stormMessage={mapSettings.stormMessage}
        />
        {nightMode && (
          <div
            className="pointer-events-none absolute inset-0 z-10"
            style={{ background: "rgba(5, 15, 55, 0.60)" }}
          />
        )}
      </div>

      {gazetteOpen && (
        <GazetteOverlay onClose={() => setGazetteOpen(false)} />
      )}

      {citizensOpen && (
        <CitizensOverlay
          onClose={() => setCitizensOpen(false)}
        />
      )}

      {questsOpen && (
        <QuestBoardOverlay cityDate={snapshot.city.currentDate} onClose={() => setQuestsOpen(false)} />
      )}

      {selectedBuilding && anchorRect && (
        <BuildingModal
          building={selectedBuilding}
          population={snapshot.population}
          buildersCount={snapshot.buildings.find((b) => b.id === "builders_guild")?.workers ?? 0}
          freeWorkers={snapshot.dailyRates.freePopulation}
          cityDate={snapshot.city.currentDate}
          onClose={handleModalClose}
          anchorRect={anchorRect}
          concealed={mapSettings.concealedBuildings.includes(selectedBuilding.id)}
        />
      )}
    </div>
  );
}


