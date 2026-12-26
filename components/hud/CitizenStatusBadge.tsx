import { useTranslation } from "@/lib/i18n";
export default function CitizenStatusBadge({ status, away, gender }: { gender?: string; status: string; away?: number }) {
  if (away && status === "exhausted") {
    return <span style={{ display: "inline-flex", flexWrap: "wrap", gap: 3 }}>
      <StatusBadge gender={gender} status="away" />
      <StatusBadge gender={gender} status={status} />
    </span>;
  }
  return <StatusBadge gender={gender} status={away && status !== "dead" ? "away" : status} />;
}

function StatusBadge({ status, gender }: { gender?: string; status: string }) {
  const tr = useTranslation();
  const cfg =
    status === "away" ? { label: "Away",    color: "#4a6a9a", bg: "rgba(74,106,154,0.10)",  border: "rgba(74,106,154,0.30)"  } :
    status === "exhausted" ? { label: "Exhausted", color: "#78500e", bg: "rgba(170,112,20,0.12)", border: "rgba(170,112,20,0.35)" } :
    status === "healthy" ? { label: "Healthy", color: "#3a7a3a", bg: "rgba(58,122,58,0.10)",   border: "rgba(58,122,58,0.30)"   } :
    status === "injured" ? { label: "Injured", color: "#8b3020", bg: "rgba(139,48,32,0.10)",   border: "rgba(139,48,32,0.30)"   } :
                           { label: "Deceased", color: "#555",   bg: "rgba(80,70,60,0.10)",    border: "rgba(80,70,60,0.30)"    };
  return (
    <span style={{
      fontSize: "var(--citizen-tag-size, 9px)",
      fontWeight: 700,
      fontFamily: "var(--font-cinzel), serif",
      textTransform: "uppercase",
      letterSpacing: "0.09em",
      color: cfg.color,
      background: cfg.bg,
      border: `1px solid ${cfg.border}`,
      padding: "2px 7px",
      borderRadius: "2px",
      whiteSpace: "nowrap",
    }}>
      {tr.individual(cfg.label, gender)}
    </span>
  );
}

