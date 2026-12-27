import { harptosToDateStr, parseHarptosDate } from "./harptos";

export const WEATHER = ["clear", "rain", "snow", "storm"] as const;
export type Weather = typeof WEATHER[number];

export function isWeather(value: unknown): value is Weather {
  return WEATHER.some(mode => mode === value);
}

export const seasons = [
  { start:"Ches", pl:"Wiosna", en:"Spring", rain:35, snow:false },
  { start:"Kythorn", pl:"Lato", en:"Summer", rain:15, snow:false },
  { start:"Eleint", pl:"Jesień", en:"Autumn", rain:45, snow:false },
  { start:"Nightal", pl:"Zima", en:"Winter", rain:0, snow:true },
];

export function forecast(date: string) {
  const { year } = parseHarptosDate(date);
  const nextIndex = seasons.findIndex(s=>harptosToDateStr(s.start,1,year)>date);
  const next = seasons[Math.max(0,nextIndex)];
  const current = seasons[nextIndex>0 ? nextIndex-1 : seasons.length-1];
  const change = harptosToDateStr(next.start,1,year+(nextIndex<0?1:0));
  return {...current,next,change,days:(Date.parse(change)-Date.parse(date))/86400000};
}

export function weatherForAdvance(date: string, roll: number): Weather {
  const season = forecast(date);
  return season.snow ? "snow" : roll < season.rain ? "rain" : "clear";
}
