/**
 * The six controls as pure setters. Every value is clamped to its range and bad values are ignored, so a
 * tampered share link can never put the model somewhere the UI can't reach.
 */
import {
  CHARGER_RANGE,
  MODULE_RANGE,
  SPEED_RANGE,
  UI_DAY_TYPES,
  WEATHER_IDS,
  withModules,
  withWeather,
  type DayTypeId,
  type Params,
  type WeatherId
} from '../model/defaults';

/** The five controls that change a scenario (Compare is the sixth; it lives in the store). */
export type ControlId = 'modules' | 'charger' | 'speed' | 'dayType' | 'weather';

export const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

export const isDayType = (v: unknown): v is DayTypeId => UI_DAY_TYPES.some((d) => d.id === v);
export const isWeather = (v: unknown): v is WeatherId => (WEATHER_IDS as unknown[]).includes(v);

/** `p` with one control changed; `p` itself when the value is not usable. */
export function setControl(p: Params, id: ControlId, value: number | string): Params {
  if (id === 'dayType') return isDayType(value) ? { ...p, dayType: value } : p;
  if (id === 'weather') return isWeather(value) ? withWeather(p, value) : p;
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return p;
  if (id === 'modules') return withModules(p, Math.round(clamp(n, MODULE_RANGE.min, MODULE_RANGE.max)));
  if (id === 'charger') return { ...p, charger_kW: Math.round(clamp(n, CHARGER_RANGE.min, CHARGER_RANGE.max)) };
  return { ...p, cruiseSpeed_kn: clamp(n, SPEED_RANGE.min, SPEED_RANGE.max) };
}

/** A and B always sail the same day in the same weather (spec §6.5): `a` with B's day and weather. */
export function shareDay(a: Params, b: Params): Params {
  return { ...a, dayType: b.dayType, weather: b.weather, refPower_kW: b.refPower_kW };
}

/** One control applied to both scenarios: day and weather go to both (shared-day rule), the rest only to B. */
export function applyToScenarios(a: Params, b: Params, id: ControlId, value: number | string): { a: Params; b: Params } {
  const nb = setControl(b, id, value);
  return { a: id === 'dayType' || id === 'weather' ? shareDay(a, nb) : a, b: nb };
}
