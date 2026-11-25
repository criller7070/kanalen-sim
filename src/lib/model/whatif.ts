/** What-if sweeps for the What-if sheet: the day re-run across a range of one control, the rest as chosen. */
import { MODULE_RANGE, CHARGER_RANGE, withModules, type Params } from './defaults';
import { charging } from './charging';
import { simulateDay } from './day';
import { weight } from './weight';

export interface BatteryPoint {
  modules: number;
  electricShare: number;
  tripsOnBattery: number;
  /** Round trips in the chosen day. */
  trips: number;
  added_t: number;
  withinWeight: boolean;
}

export interface ChargerPoint {
  charger_kW: number;
  electricShare: number;
  /** What the ship draws from the charger (kW): the charger's, or the battery's C-rate limit plus the quay load when that is lower. */
  power_kW: number;
  /** What goes into the battery (kW) after the quay load. */
  intoBattery_kW: number;
  /** The battery's C-rate, not the charger, limits the charging power. */
  cLimited: boolean;
}

/** The share of the chosen day on battery for each module count. */
export function batterySweep(p: Params, from = MODULE_RANGE.min, to = MODULE_RANGE.max, step = 2): BatteryPoint[] {
  const points: BatteryPoint[] = [];
  const steps = Math.floor((to - from) / step + 1e-9);
  for (let i = 0; i <= steps; i++) {
    const modules = from + i * step;
    const q = withModules(p, modules);
    const day = simulateDay(q);
    const w = weight(q);
    points.push({
      modules,
      electricShare: day.totals.electricShare,
      tripsOnBattery: day.trips.filter((t) => t.diesel_kWh <= 1e-9).length,
      trips: day.trips.length,
      added_t: w.added_t,
      withinWeight: w.withinWeight
    });
  }
  return points;
}

/** The share of the chosen day on battery for each charger size. */
export function chargerSweep(p: Params, from = CHARGER_RANGE.min, to = CHARGER_RANGE.max, step = 50): ChargerPoint[] {
  const points: ChargerPoint[] = [];
  const steps = Math.floor((to - from) / step + 1e-9);
  for (let i = 0; i <= steps; i++) {
    const charger_kW = from + i * step;
    const q = { ...p, charger_kW };
    const c = charging(q);
    points.push({ charger_kW, electricShare: simulateDay(q).totals.electricShare, power_kW: c.power_kW, intoBattery_kW: c.intoBattery_kW, cLimited: c.cLimited });
  }
  return points;
}

/** The first point whose share is within 0.001 of the sweep's best: more of the control buys nothing further. */
export function plateau<T extends { electricShare: number }>(pts: T[]): T | null {
  if (!pts.length) return null;
  const best = Math.max(...pts.map((x) => x.electricShare));
  return pts.find((x) => x.electricShare >= best - 0.001) ?? null;
}

/**
 * The speeds on the speed control (every 0.5 kn, 2–10.5) at which the chosen day has late departures: the
 * ferry can't keep the timetable. Everything else about the day is as chosen.
 */
export function lateSpeeds(p: Params, from_kn = 2, to_kn = 10.5, step_kn = 0.5): number[] {
  const late: number[] = [];
  const steps = Math.round((to_kn - from_kn) / step_kn);
  for (let i = 0; i <= steps; i++) {
    const cruiseSpeed_kn = Math.round((from_kn + i * step_kn) * 100) / 100;
    if (simulateDay({ ...p, cruiseSpeed_kn }).totals.lateDepartures > 0) late.push(cruiseSpeed_kn);
  }
  return late;
}
