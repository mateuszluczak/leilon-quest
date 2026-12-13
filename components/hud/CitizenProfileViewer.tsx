"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useCityUpdate } from "@/lib/sseClient";
import type { CitizenAssignmentOptions, CitizenWithDetails } from "@/lib/types";
import CivicModal from "./CivicModal";
import CitizenProfile from "./CitizenProfile";

type ProfileData = { citizens: CitizenWithDetails[]; assignment: CitizenAssignmentOptions; professionsEnabled: boolean; isDm: boolean };

/** Profiles, including relative navigation, opened outside the Citizens register. */
export default function CitizenProfileViewer({ citizenId, onClose }: { citizenId: number; onClose: () => void }) {
  const [selectedId, setSelectedId] = useState(citizenId);
  const [data, setData] = useState<ProfileData | null>(null);
  const [error, setError] = useState(false);
  const request = useRef<AbortController | null>(null);
  const load = useCallback(async () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    try {
      const response = await fetch("/api/citizens", { signal: controller.signal, cache: "no-store" });
      if (!response.ok) throw new Error("Could not load profile");
      const result: ProfileData = await response.json();
      if (!controller.signal.aborted) { setData(result); setError(false); }
    } catch { if (!controller.signal.aborted) setError(true); }
  }, []);
  useEffect(() => { void load(); return () => request.current?.abort(); }, [load]);
  useCityUpdate(load);
  const citizen = data?.citizens.find((c) => c.id === selectedId);
  if (!citizen || !data || error) return <CivicModal title="Citizen profile" register="Town register" subtitle="Details & connections" className="civic-notice-modal" closeLabel="Close citizen profile" onClose={onClose}>
    <div className="civic-notice-body">
      {error ? <><p role="alert">Could not refresh this profile.</p><button type="button" className="civic-filter" onClick={() => void load()}>Try again</button></>
        : data ? <p role="status">This citizen’s profile is no longer available.</p> : <p role="status">Loading citizen profile…</p>}
    </div>
  </CivicModal>;
  return <CitizenProfile key={citizen.id} citizen={citizen} professionsEnabled={data.professionsEnabled} isDm={data.isDm}
    assignment={data.assignment} onRefresh={load} constructionName={data.assignment.constructionName} workplaceAvailable={data.assignment.locations.some((b) => b.id === citizen.buildingId && !b.unavailableReason)}
    onClose={onClose} onViewCitizen={setSelectedId} />;
}
