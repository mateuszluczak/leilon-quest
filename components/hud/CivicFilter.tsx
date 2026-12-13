import type { ReactNode } from "react";

export default function CivicFilter({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return <button type="button" className="civic-filter" aria-pressed={active} onClick={onClick}>{children}</button>;
}
