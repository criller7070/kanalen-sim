/**
 * What the ship drawing shows at a moment: the charging arm, the power flow, propellers, cars and exhaust, all
 * read from `stateAt(day, t)` so the picture never disagrees with the numbers (CLAUDE.md rule 4).
 */
import type { DayResult, LiveState } from '../../model/day';
import type { ScheduleRow } from '../../model/schedule';
import { SHIP } from '../../model/defaults';

export interface Scene {
  /** Charging arm: 0 = parked at the tower, 1 = at the ship's socket. Always 0 on a quay without a tower. */
  arm: number;
  /** Shore connector, tower or cable: 0 = unplugged, 1 = plugged in. */
  plug: number;
  /** What carries the charge: the automatic ZPP800 tower, or today's manual shore cable. */
  via: 'tower' | 'cable';
  flow: 'charge' | 'battery' | 'diesel' | 'none';
  /** 0–1, scales the flow's dash speed and width. */
  flowStrength: number;
  /** 0–1, the propellers' turning speed. */
  propeller: number;
  cars: 'aboard' | 'off' | 'on' | 'ashore';
  exhaust: boolean;
}

/** kW that make a full-strength flow. */
const FULL_FLOW_KW = 1000;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/**
 * The scene at a moment. `stop` is the stop the ferry lies at (`stopSpan`), for the cars: they drive off in its
 * first 40 % and on in the next 40 %, then wait aboard. Without it a docked ferry has its cars aboard.
 * `hasTower` is false for today's ferry (`daytimeCharging` off): it has no tower, only a shore cable used overnight.
 */
export function sceneAt(live: LiveState, stop?: { from: number; to: number } | null, hasTower = true): Scene {
  const sailing = live.kind === 'sail';
  const flow: Scene['flow'] =
    live.shore_kW > 0 ? 'charge' : live.diesel_kW > 0 ? 'diesel' : sailing && live.battery_kW < 0 ? 'battery' : 'none';
  const kW = flow === 'charge' ? live.shore_kW : flow === 'diesel' ? live.diesel_kW : flow === 'battery' ? -live.battery_kW : 0;

  let cars: Scene['cars'] = 'aboard';
  if (live.kind === 'rest' || live.kind === 'night') cars = 'ashore';
  else if (!sailing && stop && stop.to > stop.from) {
    const f = (live.t - stop.from) / (stop.to - stop.from);
    cars = f < 0.4 ? 'off' : f < 0.8 ? 'on' : 'aboard';
  }

  return {
    arm: hasTower ? clamp01(live.plug) : 0,
    plug: clamp01(live.plug),
    via: hasTower ? 'tower' : 'cable',
    flow,
    flowStrength: clamp01(kW / FULL_FLOW_KW),
    propeller: sailing ? clamp01(live.load_kW / (SHIP.motors * SHIP.motor_kW)) : 0,
    cars,
    exhaust: live.diesel_kW > 0
  };
}

/**
 * The stop the ferry lies at, at minute `t`: from arrival to departure, the plug minutes included. Null while
 * sailing, before the first departure and during the night charge.
 */
export function stopSpan(day: DayResult, t: number): { from: number; to: number } | null {
  const segs = day.segments;
  const i = segs.findIndex((s) => s.t0 <= t && t < s.t1);
  if (i < 0 || segs[i].kind === 'sail' || segs[i].kind === 'night') return null;
  let a = i;
  let b = i;
  while (a > 0 && segs[a - 1].kind !== 'sail' && segs[a - 1].kind !== 'night') a--;
  while (b < segs.length - 1 && segs[b + 1].kind !== 'sail' && segs[b + 1].kind !== 'night') b++;
  return { from: segs[a].t0, to: segs[b].t1 };
}

/**
 * Charging minutes for the charging callout: at the Thyborøn stop under way at `t` (0 when not docked there
 * between two daytime departures), and the shortest stop in rush hours (null when the day has none).
 */
export function stopMinutes(rows: readonly ScheduleRow[], t: number): { now: number; rush: number | null } {
  let now = 0;
  for (let i = 0; i < rows.length - 1; i++) {
    if (rows[i].arriveThyboron <= t && t < rows[i + 1].departThyboron) now = rows[i].available_min;
  }
  const rush = rows.filter((r) => r.rush && !r.overnight).map((r) => r.available_min);
  return { now, rush: rush.length ? Math.min(...rush) : null };
}

/**
 * The schedule row the moment `t` belongs to: the round trip that has departed and whose charging stop runs
 * until the next departure. -1 before the first departure; the last row through the night.
 */
export function currentRow(rows: readonly ScheduleRow[], t: number): number {
  let i = -1;
  while (i + 1 < rows.length && rows[i + 1].departThyboron <= t) i++;
  return i;
}
