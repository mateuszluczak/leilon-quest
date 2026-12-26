"use client";

import { useTranslation } from "@/lib/i18n";
import { useState } from "react";
import { getPeriodsForYear, harptosToDateStr, parseHarptosDate } from "@/lib/harptos";

interface HarptosDatePickerProps {
  value: string; // YYYY-MM-DD
  onChange: (value: string) => void;
  className?: string;
}

const fieldCls =
  "rounded border border-stone-700/60 bg-stone-800/60 px-2 py-1.5 text-sm text-stone-100 focus:border-amber-600/60 focus:outline-none";

export default function HarptosDatePicker({ value, onChange, className }: HarptosDatePickerProps) {
  const tr = useTranslation();
  const init = parseHarptosDate(value || "1492-01-01");
  const [yearStr, setYearStr] = useState(String(init.year));
  const [period, setPeriod] = useState(init.periodName);
  const [day, setDay] = useState(init.day);

  // Keep incomplete edits until the parent supplies a different date.
  const [lastValue, setLastValue] = useState(value);
  if (value !== lastValue) {
    setLastValue(value);
    if (value) {
      setYearStr(String(init.year));
      setPeriod(init.periodName);
      setDay(init.day);
    }
  }

  const year = parseInt(yearStr, 10);
  const validYear = !isNaN(year) && year >= 1 && year <= 9999;
  const periods = validYear ? getPeriodsForYear(year) : getPeriodsForYear(1492);
  const currentPeriodInfo = periods.find((p) => p.name === period);
  const isFestival = currentPeriodInfo?.kind === "festival";

  function emit(y: number, p: string, d: number) {
    onChange(harptosToDateStr(p, d, y));
  }

  function handleYearChange(val: string) {
    setYearStr(val);
    const newYear = parseInt(val, 10);
    if (isNaN(newYear) || newYear < 1 || newYear > 9999) return;
    // If current period is Shieldmeet and new year is not a leap year, fall back
    const newPeriods = getPeriodsForYear(newYear);
    const periodExists = newPeriods.some((p) => p.name === period);
    const validPeriod = periodExists ? period : newPeriods[0].name;
    if (!periodExists) setPeriod(validPeriod);
    emit(newYear, validPeriod, day);
  }

  function handlePeriodChange(newPeriod: string) {
    setPeriod(newPeriod);
    const newPeriodInfo = periods.find((p) => p.name === newPeriod);
    const newIsFestival = newPeriodInfo?.kind === "festival";
    const newDay = newIsFestival ? 1 : day;
    if (newIsFestival) setDay(1);
    if (validYear) emit(year, newPeriod, newDay);
  }

  function handleDayChange(val: string) {
    const newDay = parseInt(val, 10);
    if (isNaN(newDay)) return;
    const clamped = Math.max(1, Math.min(30, newDay));
    setDay(clamped);
    if (validYear) emit(year, period, clamped);
  }

  return (
    <div className={`flex items-center gap-2 flex-wrap ${className ?? ""}`}>
      <input
        type="number"
        value={yearStr}
        onChange={(e) => handleYearChange(e.target.value)}
        min={1}
        max={9999}
        className={`${fieldCls} w-20`}
        placeholder={tr("Year")}
        title={tr("DR Year")}
      />
      <select
        value={period}
        onChange={(e) => handlePeriodChange(e.target.value)}
        className={`${fieldCls} flex-1 min-w-[150px]`}
      >
        {periods.map((p) => (
          <option key={p.name} value={p.name}>
            {p.name}{p.kind === "festival" ? tr(" (festival)") : ""}
          </option>
        ))}
      </select>
      {!isFestival && (
        <input
          type="number"
          value={day}
          onChange={(e) => handleDayChange(e.target.value)}
          min={1}
          max={30}
          className={`${fieldCls} w-16`}
          placeholder={tr("Day")}
          title={tr("Day of month (1–30)")}
        />
      )}
    </div>
  );
}
