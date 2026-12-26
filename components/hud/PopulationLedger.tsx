import { useTranslation } from "@/lib/i18n";
import styles from "./PopulationLedger.module.css";
import type { EconomySnapshot } from "@/lib/economy";

const groups = [
  ["working", "Working", "#476546"],
  ["available", "Available", "#b68732"],
  ["paused", "Awaiting reopening", "#906344"],
  ["injured", "Injured", "#a04632"],
  ["away", "Away", "#536e82"],
  ["other", "Outside workforce", "#918675"],
] as const;

export default function PopulationLedger({ population }: { population: EconomySnapshot["population"] }) {
  const tr = useTranslation();
  const { total, present, genders, jobs, races, workingNotables, children, adults, elders } = population;
  const segments = groups.filter(([key]) => jobs[key] || key === "working" || key === "available");
  return (
    <section className="population-ledger">
      <div className="economy-section-heading">
        <h3>{tr("Population")}</h3>
        <span>
          {total} {tr("residents")}{races.length > 0 && tr.format(" · {0} working · {1} in town", jobs.working, present)}
        </span>
      </div>
      {!races.length ? <p className="economy-note">{tr("No individual residents recorded yet.")}</p> :
        <div className="population-columns">
          <section>
            <h4>{tr("Workforce")}</h4>
            <div className="population-work">
              <div className="population-ring" aria-hidden>
                <svg viewBox="0 0 100 100">
                  {segments.map(([key, , color], i) => {
                    const offset = segments.slice(0, i).reduce((n, [id]) => n + jobs[id], 0);
                    return <circle key={key} cx="50" cy="50" r="42" pathLength={total} fill="none"
                      stroke={color} strokeWidth="13" strokeDasharray={`${jobs[key]} ${total}`}
                      strokeDashoffset={-offset} transform="rotate(-90 50 50)" />;
                  })}
                </svg>
                <span>{Math.round(jobs.working * 100 / total)}%<small>{tr("working")}</small></span>
              </div>
              <ul>{segments.map(([key, name, color]) => (
                <li key={key}><i style={{ background: color }} />{tr(name)}<b>{jobs[key]}</b></li>
              ))}</ul>
            </div>
            <p className="economy-note">{tr.format("Working includes {0} notable citizen{1} on duty.", workingNotables, workingNotables === 1 ? "" : "s")}</p>
            {jobs.paused > 0 && <p className="economy-note">
              {tr("These residents are assigned to buildings in ruins or under construction.")}
              {population.pausedSites.map(site => (
                <span key={site.name} style={{ display: "block" }}>{tr(site.name)} · {tr(site.reason)} ({site.count})</span>
              ))}
            </p>}
            <h4 className={styles.ageTitle}>{tr("Residents by age")}</h4>
            <div className="population-ages">
              <span>{tr("Children")} <b>{children}</b></span><span>{tr("Adults")} <b>{adults}</b></span><span>{tr("Elders")} <b>{elders}</b></span>
            </div>
            <AgeHistogram bands={population.ageBands} total={total} />
          </section>
          <section>
            <h4>{tr("Residents by race")}</h4>
            <Distribution entries={races.map(({ race, count }) => [race, count])} total={total} />
            <h4>{tr("Residents by gender")}</h4>
            <Distribution entries={Object.entries(genders).filter(([key, n]) => n || key === "female" || key === "male")} total={total} />
          </section>
        </div>}
    </section>
  );
}

function Distribution({ entries, total }: { entries: [string, number][]; total: number }) {
  const tr = useTranslation();
  return (
    <ul className={styles.distribution}>{entries.map(([label, count]) => (
      <li key={label}>
        <span>{tr(label)}</span>
        <svg aria-hidden="true" width="100%" height="7">
          <rect width="100%" height="7" rx="2" fill="#8b6a3024" />
          <rect width={`${100 * count / total}%`} height="7" rx="2" fill="#94702e" />
        </svg>
        <b>{count}</b><small>{tr((100 * count / total).toLocaleString("en", { maximumFractionDigits: 1 }))}%</small>
      </li>
    ))}</ul>
  );
}

function AgeHistogram({ bands, total }: { bands: EconomySnapshot["population"]["ageBands"]; total: number }) {
  const tr = useTranslation();
  const peak = Math.max(...bands.map(band => band.count));
  const unknown = total - bands.reduce((sum, band) => sum + band.count, 0);
  return (
    <>
      {peak > 0 && <ul className={styles.histogram} aria-label={tr("Residents by age in years")}>
        {bands.map(({ label, count }) => (
          <li key={label}>
            <span className={styles.column}>
              <b>{count}</b>
              <i aria-hidden style={{ height: `${100 * count / peak}%` }} />
            </span>
            <span>{tr(label)}</span>
          </li>
        ))}
      </ul>}
      {unknown > 0 && <p className="economy-note">{tr("Age unrevealed ·")} {unknown}</p>}
    </>
  );
}
