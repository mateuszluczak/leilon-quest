"use client";

import { ResourceIcon } from "@/components/hud/CityIcons";
import { resourceDisplay } from "@/lib/resource-display";

import { useTranslation } from "@/lib/i18n";
import { useState } from "react";
import { formatHarptosDate } from "@/lib/harptos";
import { daysBetween } from "@/lib/resources";
import type { ResourceHistory } from "@/lib/resource-history";
import type { Resource } from "@/lib/economy";
import { useIsMobile } from "@/lib/useMediaQuery";
import CivicFilter from "./CivicFilter";

const COLORS = { gold: "#8b6a20", materials: "#3a6a7a", food: "#58733c" };
const shortDate = (date: string) => formatHarptosDate(date).split(",")[0];

export default function ResourceHistoryChart({ history, currentDate }: { history: ResourceHistory; currentDate: string }) {
  const tr = useTranslation();
  const { number } = resourceDisplay(tr.language);
  const fmt = (n: number | null) => n === null ? tr("No reliable balance") : number(n);
  const isMobile = useIsMobile();
  const canvasWidth = isMobile ? 400 : 720;
  const [resource, setResource] = useState<Resource>("gold");
  const [period, setPeriod] = useState(30);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const points = history.points.filter((p) => daysBetween(p.date, currentDate) <= period);
  const selectedIndex = Math.max(0, points.findIndex((p) => p.date === selectedDate));
  const index = selectedDate && points.some((p) => p.date === selectedDate) ? selectedIndex : points.length - 1;
  const selected = points[index];
  const values = points.map((p) => p[resource]).filter((n): n is number => n !== null);
  const lo = Math.min(0, ...values), hi = Math.max(0, ...values);
  const padding = Math.max((hi - lo) * .1, 1);
  const min = lo - padding, max = hi + padding;
  const left = isMobile ? 48 : 60, top = 18, width = canvasWidth - left - 30, height = 166;
  const duration = Math.max(1, daysBetween(points[0]?.date ?? currentDate, currentDate));
  const x = (date: string) => left + daysBetween(points[0]?.date ?? currentDate, date) / duration * width;
  const y = (value: number) => top + (max - value) / (max - min) * height;
  let path = "", penDown = false;
  for (const point of points) {
    const value = point[resource];
    if (value === null) { penDown = false; continue; }
    path += `${penDown ? "L" : "M"}${x(point.date)},${y(value)} `;
    penDown = true;
  }
  return <section className="economy-history">
    <div className="economy-section-heading"><h3>{tr("Resource history")}</h3><span>{tr("Past")} {period} {tr("game days")}</span></div>
    <div className="economy-history-controls"><div>{(["gold", "materials", "food"] as Resource[]).map((r) => <CivicFilter key={r} active={resource === r} onClick={() => setResource(r)}><ResourceIcon resource={r}/> {tr.resource(r)}</CivicFilter>)}</div><div>{[10, 30].map((days) => <CivicFilter key={days} active={period === days} onClick={() => { setPeriod(days); setSelectedDate(null); }}>{days} {tr("days")}</CivicFilter>)}</div></div>
    <p className="economy-note">{tr("Reconstructed from recorded production, trade, donations and spending. Points show recorded dates, rather than daily snapshots.")}</p>
    {points.length < 2 && <p className="economy-note">{tr("Only today’s balance is available in this period. More recorded dates will extend the chart.")}</p>}
    <div className="economy-history-readout" aria-live="polite"><span>{selected ? shortDate(selected.date) : tr("Today")}</span><strong style={{ color: COLORS[resource] }}>{selected ? fmt(selected[resource]) : "—"}{selected?.[resource] != null && <small>{tr(resource)}</small>}</strong></div>
    <svg viewBox={`0 0 ${canvasWidth} 222`} className="economy-history-chart" role="img" aria-label={tr.format("{0} balances for recorded dates in the past {1} days", resource, period)}
      onPointerMove={(event) => {
        const rect = event.currentTarget.getBoundingClientRect();
        const pointerX = (event.clientX - rect.left) / rect.width * canvasWidth;
        let nearest = 0;
        points.forEach((p, i) => { if (Math.abs(x(p.date) - pointerX) < Math.abs(x(points[nearest].date) - pointerX)) nearest = i; });
        if (points[nearest]) setSelectedDate(points[nearest].date);
      }}>
      <title>{tr(resource)} {tr("balance history. Exact recorded values are also available in the table below.")}</title>
      {[0, .5, 1].map((fraction) => {
        const value = min + (max - min) * fraction;
        return <g key={fraction}><line x1={left} x2={left + width} y1={y(value)} y2={y(value)} stroke="#8b6a3028" /><text x={left - 10} y={y(value) + 4} textAnchor="end">{Math.round(value).toLocaleString("en-US")}</text></g>;
      })}
      {min < 0 && max > 0 && <line x1={left} x2={left + width} y1={y(0)} y2={y(0)} stroke="#8b6a3055" strokeDasharray="4 4" />}
      <path d={path} fill="none" stroke={COLORS[resource]} strokeWidth="2.5" strokeLinejoin="round" />
      {points.map((p) => p[resource] === null ? null : <circle key={p.date} cx={x(p.date)} cy={y(p[resource]!)} r={p.date === selected?.date ? 5 : 3} fill={COLORS[resource]}><title>{shortDate(p.date)}: {fmt(p[resource])} {tr(resource)}</title></circle>)}
      {selected && <line x1={x(selected.date)} x2={x(selected.date)} y1={top} y2={top + height} stroke={COLORS[resource]} opacity=".25" />}
      {points.length > 0 && <text x={left} y="211">{shortDate(points[0].date)}</text>}
      {points.length > 1 && <text x={left + width} y="211" textAnchor="end">{shortDate(points[points.length - 1].date)}</text>}
    </svg>
    {points.length > 1 && <label className="economy-history-slider">{tr("Inspect recorded dates")}<input type="range" min={0} max={points.length - 1} step={1} value={index} aria-label={tr("Inspect recorded balance")} aria-valuetext={selected ? `${shortDate(selected.date)}: ${fmt(selected[resource])} ${selected[resource] === null ? "" : tr(resource)}` : ""} onChange={(event) => setSelectedDate(points[Number(event.target.value)].date)} /></label>}
    {history.incomplete && <p className="economy-note">{tr("Earlier balances with incomplete or ambiguous records are omitted. No values are inferred across a calendar rewind or an unrecognised resource entry.")}</p>}
    <details className="economy-history-table"><summary>{tr("View recorded balances")}</summary><div><table><caption>{tr("Balances reconstructed from the available audit log")}</caption><thead><tr><th>{tr("Date")}</th><th>{tr("Gold")}</th><th>{tr("Materials")}</th><th>{tr("Food")}</th></tr></thead><tbody>{points.map((point) => <tr key={point.date}><th scope="row">{shortDate(point.date)}</th>{(["gold", "materials", "food"] as const).map((r) => <td key={r}>{point[r] === null ? "—" : fmt(point[r])}</td>)}</tr>)}</tbody></table></div></details>
  </section>;
}
