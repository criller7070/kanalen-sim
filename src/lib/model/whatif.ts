/** What-if sweeps for the What-if sheet: the day re-run across a range of one control, the rest as chosen. */
import { MODULE_RANGE, CHARGER_RANGE, withModules, type Params } from './defaults';
import { charging } from './charging';
import { simulateDay } from './day';
import { weight } from './weight';

export interface BatteryPoint {
  modules: number;
  electricShare: number;
  tripsOnBattery: number;
  added_t: number;
  withinWeight: boolean;
}

export interface ChargerPoint {
  charger_kW: number;
  electricShare: number;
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
    points.push({ charger_kW, electricShare: simulateDay(q).totals.electricShare, cLimited: charging(q).cLimited });
  }
  return points;
}

/** The first point whose share is within 0.001 of the sweep's best: more of the control buys nothing further. */
export function plateau<T extends { electricShare: number }>(pts: T[]): T | null {
  if (!pts.length) return null;
  const best = Math.max(...pts.map((x) => x.electricShare));
  return pts.find((x) => x.electricShare >= best - 0.001) ?? null;
}
