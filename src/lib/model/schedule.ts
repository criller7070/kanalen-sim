/**
 * The departure schedule: one row per round trip, read straight from the day's trips so the table, the chart and
 * the drawing agree. Also the clock format that keeps a day running past midnight readable.
 */
import type { Params } from './defaults';
import { charging } from './charging';
import type { DayResult } from './day';
import { formatTime, MIN_PER_DAY } from './timetable';

/** Minutes after midnight → "HH:MM", or "HH:MM +1d" once the day has run past midnight. */
export function formatClock(min: number): string {
  const days = Math.floor(Math.round(min) / MIN_PER_DAY);
  return days >= 1 ? `${formatTime(min)} +${days}d` : formatTime(min);
}

export interface ScheduleRow {
  n: number;
  departThyboron: number;
  arriveAgger: number;
  departAgger: number;
  arriveThyboron: number;
  /** Minutes behind the timetable: the worse of the two departures of the round trip. */
  late_min: number;
  /** The next Thyborøn departure is 40 min or less after this one. */
  rush: boolean;
  socReturn_kWh: number;
  socReturn_pct: number;
  /** Time at Thyborøn that can be used for charging: the stop minus the plug time (the night, on the last row). */
  available_min: number;
  /** Effective power into the battery: the charger, capped by the C-rate, minus the quay load. 0 when the cable is overnight only. */
  chargePower_kW: number;
  added_kWh: number;
  added_pct: number;
  /** Minutes of charging until the battery is full; null when it does not fill during the stop. */
  fullAfter_min: number | null;
  /** The row(s) where the battery is lowest on return to Thyborøn. */
  lowest: boolean;
  /** No diesel during the round trip. */
  onBattery: boolean;
  /** The last row: the night at Thyborøn follows. */
  overnight: boolean;
}

const RUSH_GAP_MIN = 40;
const EPS = 1e-6;

export function scheduleRows(p: Params, day: DayResult): ScheduleRow[] {
  const ch = charging(p);
  const cap = day.capacity_kWh;
  const pct = (kWh: number) => (cap > 0 ? (kWh / cap) * 100 : 0);
  const lowestSoc = day.trips.length ? Math.min(...day.trips.map((t) => t.socArriveThyboron_kWh)) : 0;

  return day.trips.map((t, i) => {
    const overnight = i === day.trips.length - 1;
    const next = day.departures[i + 1];
    let available_min: number;
    let chargePower_kW: number;
    let added_kWh: number;
    let fullAfter_min: number | null;

    if (overnight) {
      // The night: no quay load, so the whole charging power goes into the battery.
      const n = day.overnight;
      available_min = n.available_min;
      chargePower_kW = n.power_kW;
      added_kWh = Math.min(n.needed_kWh, (n.power_kW * n.available_min) / 60);
      fullAfter_min = n.ok && Number.isFinite(n.needed_min) ? n.needed_min : null;
    } else {
      available_min = Math.max(0, t.dockThyboron_min - p.plugTime_min);
      chargePower_kW = ch.dayPower_kW > 0 ? ch.intoBattery_kW : 0;
      added_kWh = t.charged_kWh;
      const toFull_min = chargePower_kW > 0 ? ((day.limits.max - t.socArriveThyboron_kWh) / chargePower_kW) * 60 : Infinity;
      fullAfter_min = toFull_min <= available_min + EPS ? Math.max(0, toFull_min) : null;
    }

    return {
      n: t.n,
      departThyboron: t.departThyboron,
      arriveAgger: t.arriveAgger,
      departAgger: t.departAgger,
      arriveThyboron: t.arriveThyboron,
      late_min: Math.max(0, t.lateThyboron_min, t.lateAgger_min),
      rush: next !== undefined && next - day.departures[i] <= RUSH_GAP_MIN,
      socReturn_kWh: t.socArriveThyboron_kWh,
      socReturn_pct: pct(t.socArriveThyboron_kWh),
      available_min,
      chargePower_kW,
      added_kWh,
      added_pct: pct(added_kWh),
      fullAfter_min,
      lowest: Math.abs(t.socArriveThyboron_kWh - lowestSoc) < EPS,
      onBattery: t.diesel_kWh <= 1e-9,
      overnight
    };
  });
}
