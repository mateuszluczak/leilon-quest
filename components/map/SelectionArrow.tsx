import { ChevronDown } from "lucide-react";

export default function SelectionArrow() {
  return <ChevronDown aria-hidden="true" size={20} color="#ffe7a4" strokeWidth={3}
    className="pointer-events-none" style={{filter:"drop-shadow(0 1px 2px #170e05)"}} />;
}
