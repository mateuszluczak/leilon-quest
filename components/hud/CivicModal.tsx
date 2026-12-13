"use client";

import { useEffect, useRef, type ReactNode } from "react";
import MobileNavigation from "./MobileNavigation";
import CivicHeader from "./CivicHeader";

/** Shared frame for the player-facing city registers and citizen profiles. */
export default function CivicModal({ title, subtitle, register, onClose, children, className = "", leading, actions, closeLabel, navigation = false }: {
  title: string;
  subtitle: ReactNode;
  register: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
  leading?: ReactNode;
  actions?: ReactNode;
  closeLabel?: string;
  navigation?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  return <dialog ref={dialog} className={`civic-modal ${className}`} aria-label={title}
    onCancel={(event) => { event.preventDefault(); event.stopPropagation(); onClose(); }}
    onClick={(event) => {
      if (event.target !== event.currentTarget) return;
      const rect = event.currentTarget.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onClose();
    }}>
    <CivicHeader title={title} subtitle={subtitle} register={register} onClose={onClose} leading={leading} actions={actions} closeLabel={closeLabel} />
    {children}
    {navigation && <MobileNavigation />}
  </dialog>;
}
