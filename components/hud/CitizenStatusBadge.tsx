export default function CitizenStatusBadge({ status, away }: { status: string; away?: number }) {
  const cfg =
    away && status !== "dead" ? { label: "Away",    color: "#4a6a9a", bg: "rgba(74,106,154,0.10)",  border: "rgba(74,106,154,0.30)"  } :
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
      {cfg.label}
    </span>
  );
}

