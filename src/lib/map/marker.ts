/**
 * The Route sheet's ferry marker (spec §8): "{speed} kn · {battery} % · {kWh} kWh this crossing" while sailing,
 * read from the model's timeline at the clock's minute.
 */
import type { DayResult, LiveState } from '../model/day';
import type { Crossing } from '../model/sailing';
import { momentParts, num } from '../app/format';

/**
 * Energy used so far on the crossing under way at minute `t` (propulsion + hotel), 0 when docked.
 * A crossing split where the battery runs out keeps its load, so the sum runs over every segment of it.
 */
export function crossingSoFar_kWh(day: DayResult, t: number): number {
  const now = day.segments.find((s) => s.kind === 'sail' && s.t0 <= t && t < s.t1);
  if (!now) return 0;
  let kWh = 0;
  for (const s of day.segments) {
    if (s.kind !== 'sail' || s.span0 !== now.span0 || s.t0 >= t) continue;
    kWh += (s.load_kW * (Math.min(t, s.t1) - s.t0)) / 60;
  }
  return kWh;
}

/** The marker's label: sailing, the speed, battery and kWh this crossing; docked, where and what. */
export function ferryLabel(live: LiveState, c: Crossing, used_kWh: number, plugTime_min: number): string {
  const pct = `${num(live.soc_pct)} %`;
  if (live.kind === 'sail') return `${num(c.speed_kn, Number.isInteger(c.speed_kn) ? 0 : 1)} kn · ${pct} · ${num(used_kWh)} kWh this crossing`;
  const m = momentParts(live, plugTime_min);
  return `${m.place} · ${m.activity} · ${pct}`;
}
