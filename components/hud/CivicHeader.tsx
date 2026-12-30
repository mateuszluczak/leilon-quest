import { useParchmentSound } from "./Parchment";
import { useTranslation } from "@/lib/i18n";
import { useSwipeBack } from "./MobileBack";
import type { ReactNode } from "react";
import { ArrowLeft, X } from "lucide-react";

export type CivicHeaderProps = {
  title: string;
  subtitle?: ReactNode;
  onClose: () => void;
  leading?: ReactNode;
  actions?: ReactNode;
  closeLabel?: string;
  compact?: boolean;
};

export default function CivicHeader({ title, subtitle, onClose, leading, actions, closeLabel, compact = false }: CivicHeaderProps) {
  const tr = useTranslation();
  const back = useSwipeBack();
  useParchmentSound();
  return <header style={actions ? { gap: 8 } : undefined} className={`civic-modal-header${compact ? " civic-modal-header-compact" : ""}`}>
    <div className="civic-modal-heading">{leading}<div>
      <h2 className="civic-modal-title">{title}</h2>
      {subtitle && <p className="civic-modal-subtitle">{subtitle}</p>}
    </div></div>
    {actions && <div style={{ marginLeft: "auto", flexShrink: 0 }}>{actions}</div>}
    <button ref={back} type="button" className="civic-modal-close" aria-label={tr(closeLabel ?? `Close ${title}`)} onClick={onClose}><ArrowLeft size={20} className="civic-back-icon" /><X size={18} className="civic-close-icon" /></button>
  </header>;
}
