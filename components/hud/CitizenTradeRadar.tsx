import { useTranslation } from "@/lib/i18n";
import type { Experience } from "@/lib/trades";
import { TRADES, tradeLevel } from "@/lib/trades";

export default function CitizenTradeRadar({ citizen, activeTradeId }: { citizen: Experience & { id: number }; activeTradeId: string | null }) {
  const tr = useTranslation();
  const cx = 180, cy = 156, radius = 100;
  const point = (index: number, distance: number) => {
    const angle = -Math.PI / 2 + index * 2 * Math.PI / TRADES.length;
    return { x: cx + Math.cos(angle) * distance, y: cy + Math.sin(angle) * distance };
  };
  const polygon = (distance: number) => TRADES.map((_, index) => { const p = point(index, distance); return `${p.x},${p.y}`; }).join(" ");
  const values = TRADES.map((trade, index) => {
    const level = tradeLevel(citizen[trade.field]);
    const ratio = Math.max(0, Math.min(1, (level.efficiency - 0.9) / 0.25));
    return { trade, level, point: point(index, radius * ratio), label: point(index, 138) };
  });
  return (
    <figure className="citizen-trade-radar">
      <svg viewBox="0 0 360 320" role="img" aria-labelledby={`trade-radar-title-${citizen.id} trade-radar-desc-${citizen.id}`}>
        <title id={`trade-radar-title-${citizen.id}`}>{tr("Trade proficiency radar")}</title>
        <desc id={`trade-radar-desc-${citizen.id}`}>{values.map(({ trade, level }) => tr.format("{0}: {1}, {2} percent", tr(trade.name), tr(level.name), Math.round(level.efficiency * 100))).join(". ")}{tr(". Centre is 90 percent; outer ring is 115 percent.")}</desc>
        {[0.25, 0.5, 0.75, 1].map((ratio) => <polygon key={ratio} points={polygon(radius * ratio)} className="citizen-radar-grid" />)}
        {TRADES.map((trade, index) => { const p = point(index, radius); return <line key={trade.id} x1={cx} y1={cy} x2={p.x} y2={p.y} className="citizen-radar-axis" />; })}
        <polygon points={values.map(({ point: p }) => `${p.x},${p.y}`).join(" ")} className="citizen-radar-shape" />
        {values.map(({ trade, level, point: p, label }) => <g key={trade.id}>
          <circle cx={p.x} cy={p.y} r={trade.id === activeTradeId ? 4 : 3} className="citizen-radar-point" />
          <text x={label.x} y={label.y - 3} textAnchor="middle" className={`citizen-radar-label ${trade.id === activeTradeId ? "is-active" : ""}`}>{tr(trade.name)}</text>
          <text x={label.x} y={label.y + 13} textAnchor="middle" className="citizen-radar-value">{Math.round(level.efficiency * 100)}%</text>
        </g>)}
      </svg>
      <figcaption>{tr("Proficiency · centre 90% → outer ring 115%")}</figcaption>
    </figure>
  );
}
