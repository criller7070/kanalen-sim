/**
 * What the ship drawing shows at a moment: the charging arm, the power flow, propellers, cars and exhaust.
 * Task 10 adds `sceneAt(live)`, driven by the clock; until then the sheet shows one still moment (08:45) through
 * `stillScene`.
 */
import type { LiveState } from '../../model/day';
import type { ScheduleRow } from '../../model/schedule';

export interface Scene {
  /** Charging arm: 0 = parked at the tower, 1 = at the ship's socket. */
  arm: number;
  flow: 'charge' | 'battery' | 'diesel' | 'none';
  /** 0–1, scales the flow's dash speed and width. */
  flowStrength: number;
  /** 0–1, the propellers' turning speed. */
  propeller: number;
  cars: 'aboard' | 'off' | 'on' | 'ashore';
  exhaust: boolean;
}

/** Docked at Thyborøn and charging, cars driving on (the reference's 08:45). */
export const PLUGGED_IN: Scene = { arm: 1, flow: 'charge', flowStrength: 0.88, propeller: 0, cars: 'on', exhaust: false };

/** Arm parked, nothing flowing: the still picture when the ferry isn't charging at the moment shown. */
export const PARKED: Scene = { arm: 0, flow: 'none', flowStrength: 0, propeller: 0, cars: 'aboard', exhaust: false };

/**
 * The still moment's scene: plugged in only when the model says the ferry is charging then (at 3 kn it is
 * still at sea at 08:45), so the picture never shows power the numbers don't have.
 */
export function stillScene(live: LiveState): Scene {
  return live.shore_kW > 0 ? PLUGGED_IN : PARKED;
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
