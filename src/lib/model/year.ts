/** A whole year: every day type of the timetable, weighted by its number of days. */
import { DAY_TYPES, type DayTypeId, type Params } from './defaults';
import { simulateDay, type DayTotals, type SimOptions } from './day';
import { daysPerYear } from './timetable';

export interface YearTotals {
  byDayType: { id: DayTypeId; days: number; totals: DayTotals }[];
  days: number;
  /** Round trips. */
  trips: number;
  energy_kWh: number;
  diesel_kWh: number;
  dieselLitres: number;
  electric_kWh: number;
  /** 1 − diesel ÷ energy over the whole year. */
  electricShare: number;
  grid_kWh: number;
}

export function simulateYear(p: Params, opts: Omit<SimOptions, 'dayType'> = {}): YearTotals {
  const days = daysPerYear(p);
  const byDayType = DAY_TYPES.map((id) => ({ id, days: days[id], totals: simulateDay(p, { ...opts, dayType: id }).totals }));
  const total = (f: (t: DayTotals) => number) => byDayType.reduce((acc, d) => acc + d.days * f(d.totals), 0);
  const energy_kWh = total((t) => t.energy_kWh);
  const diesel_kWh = total((t) => t.diesel_kWh);
  return {
    byDayType,
    days: byDayType.reduce((acc, d) => acc + d.days, 0),
    trips: total((t) => t.trips),
    energy_kWh,
    diesel_kWh,
    dieselLitres: diesel_kWh * p.litresPerKWh,
    electric_kWh: energy_kWh - diesel_kWh,
    electricShare: energy_kWh > 0 ? 1 - diesel_kWh / energy_kWh : 1,
    grid_kWh: total((t) => t.grid_kWh)
  };
}
