"use client";
import { createContext, useContext, useEffect } from "react";
import type { AudioScene } from "@/lib/city-audio";

export const ParchmentAudio = createContext<AudioScene | null>(null);
export function useParchmentSound() {
  const scene=useContext(ParchmentAudio);
  useEffect(()=>{ scene?.parchment?.(); },[scene]);
}
