export const WEATHER = ["clear", "rain", "snow", "storm"] as const;
export type Weather = typeof WEATHER[number];

export function isWeather(value: unknown): value is Weather {
  return WEATHER.some(mode => mode === value);
}
