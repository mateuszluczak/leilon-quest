/**
 * Calendar of Harptos — Forgotten Realms date system.
 *
 * Structure per year:
 *   12 months of 30 days + 5 intercalary festival days = 365 days.
 *   Leap years (year % 4 === 0) add a 6th festival day "Shieldmeet" after Midsummer = 366 days.
 *
 * Dates are stored internally as YYYY-MM-DD strings using the Gregorian representation
 * (JavaScript Date) purely as a sortable day-of-year encoding. The year number equals the
 * Dale Reckoning year; day-of-year maps 1-to-1 to the Harptos calendar structure.
 */

type Segment = {
  name: string;
  kind: "month" | "festival";
  start: number; // 1-indexed day of year
  duration: number;
};

const BASE_PERIODS: { name: string; kind: "month" | "festival"; duration: number }[] = [
  { name: "Hammer",             kind: "month",   duration: 30 },
  { name: "Midwinter",          kind: "festival", duration: 1  },
  { name: "Alturiak",           kind: "month",   duration: 30 },
  { name: "Ches",               kind: "month",   duration: 30 },
  { name: "Tarsakh",            kind: "month",   duration: 30 },
  { name: "Greengrass",         kind: "festival", duration: 1  },
  { name: "Mirtul",             kind: "month",   duration: 30 },
  { name: "Kythorn",            kind: "month",   duration: 30 },
  { name: "Flamerule",          kind: "month",   duration: 30 },
  { name: "Midsummer",          kind: "festival", duration: 1  },
  // Shieldmeet inserted here for leap years
  { name: "Eleasis",            kind: "month",   duration: 30 },
  { name: "Eleint",             kind: "month",   duration: 30 },
  { name: "Highharvestide",     kind: "festival", duration: 1  },
  { name: "Marpenoth",          kind: "month",   duration: 30 },
  { name: "Uktar",              kind: "month",   duration: 30 },
  { name: "The Feast of the Moon", kind: "festival", duration: 1 },
  { name: "Nightal",            kind: "month",   duration: 30 },
];

export function isHarptosLeapYear(year: number): boolean {
  return year % 4 === 0;
}

function buildSegments(year: number): Segment[] {
  const leap = isHarptosLeapYear(year);
  const segments: Segment[] = [];
  let d = 1;

  for (const p of BASE_PERIODS) {
    // Insert Shieldmeet after Midsummer on leap years
    if (p.name === "Eleasis" && leap) {
      segments.push({ name: "Shieldmeet", kind: "festival", start: d, duration: 1 });
      d += 1;
    }
    segments.push({ name: p.name, kind: p.kind, start: d, duration: p.duration });
    d += p.duration;
  }

  return segments;
}

function dayOfYear(dateStr: string): number {
  const [y, m, day] = dateStr.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, day));
  const start = new Date(Date.UTC(y, 0, 1));
  return Math.floor((date.getTime() - start.getTime()) / 86_400_000) + 1;
}

/** Format a stored YYYY-MM-DD string as a Harptos date, e.g. "1 Tarsakh, 1492 DR" */
export function formatHarptosDate(dateStr: string): string {
  if (!dateStr) return "";
  const year = parseInt(dateStr.split("-")[0], 10);
  const doy = dayOfYear(dateStr);
  const segments = buildSegments(year);

  for (const seg of segments) {
    if (doy >= seg.start && doy < seg.start + seg.duration) {
      if (seg.kind === "festival") return `${seg.name}, ${year} DR`;
      return `${doy - seg.start + 1} ${seg.name}, ${year} DR`;
    }
  }

  return dateStr; // fallback — should never happen for valid dates
}

/** Convert a Harptos period name + day number + DR year to a YYYY-MM-DD string.
 *  For festival periods pass day = 1 (festivals have no day number). */
export function harptosToDateStr(periodName: string, day: number, year: number): string {
  const segments = buildSegments(year);
  const seg = segments.find((s) => s.name === periodName);
  if (!seg) return `${year}-01-01`;

  const doy = seg.start + (seg.kind === "month" ? Math.max(0, day - 1) : 0);

  // Date.UTC with day overflow converts day-of-year to the correct calendar date
  const date = new Date(Date.UTC(year, 0, doy));
  return date.toISOString().slice(0, 10);
}

/** All periods for a given DR year (includes Shieldmeet for leap years). */
export function getPeriodsForYear(year: number): { name: string; kind: "month" | "festival" }[] {
  return buildSegments(year).map(({ name, kind }) => ({ name, kind }));
}

/** Parse a YYYY-MM-DD string back into its Harptos components. */
export function parseHarptosDate(dateStr: string): { year: number; periodName: string; day: number } {
  if (!dateStr) return { year: 1492, periodName: "Hammer", day: 1 };
  const year = parseInt(dateStr.split("-")[0], 10);
  const doy = dayOfYear(dateStr);
  const segments = buildSegments(year);
  for (const seg of segments) {
    if (doy >= seg.start && doy < seg.start + seg.duration) {
      return {
        year,
        periodName: seg.name,
        day: seg.kind === "month" ? doy - seg.start + 1 : 1,
      };
    }
  }
  return { year, periodName: "Hammer", day: 1 };
}

/** Add N calendar days to a YYYY-MM-DD date string. */
export function addDays(dateStr: string, n: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** One upcoming occurrence of each festival, plus all dates crossed by a time advance. */
export function festivalsFrom(today: string, through = today) {
  const start = parseHarptosDate(today).year;
  const end = Math.max(start + 4, parseHarptosDate(through).year);
  const seen = new Set<string>();
  const festivals: {name:string; date:string; days:number}[] = [];
  for (let year=start;year<=end;year++) {
    for (const period of buildSegments(year)) {
      if (period.kind !== "festival") continue;
      const date = harptosToDateStr(period.name,1,year);
      if (date<today || (date>through && seen.has(period.name))) continue;
      seen.add(period.name);
      festivals.push({name:period.name,date,days:(Date.parse(date)-Date.parse(today))/86400000});
    }
  }
  return festivals;
}

export function festivalCountdown(days:number, pl:boolean) {
  if (days===0) return pl?"dzisiaj":"today";
  if (days===1) return pl?"jutro":"tomorrow";
  return pl ? `za ${days} dni` : `in ${days} days`;
}
