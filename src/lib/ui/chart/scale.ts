/** Scales and series for the SVG charts: plain functions, so the charts stay thin and the maths is tested. */
import type { DayResult } from '../../model/day';
import type { ScheduleRow } from '../../model/schedule';

/** Maps [d0, d1] linearly onto [r0, r1]. An empty domain maps everything to r0. */
export function linear(d0: number, d1: number, r0: number, r1: number): (x: number) => number {
  const k = d1 === d0 ? 0 : (r1 - r0) / (d1 - d0);
  return (x) => r0 + (x - d0) * k;
}

/** About `count` evenly spaced round numbers (1, 2 or 5 × 10ⁿ apart) inside [d0, d1], as d3's ticks. */
export function ticks(d0: number, d1: number, count: number): number[] {
  if (!(count > 0) || !Number.isFinite(d0) || !Number.isFinite(d1)) return [];
  if (d0 === d1) return [d0];
  const lo = Math.min(d0, d1);
  const hi = Math.max(d0, d1);
  const raw = (hi - lo) / count;
  const power = 10 ** Math.floor(Math.log10(raw));
  const error = raw / power;
  const step = power * (error >= Math.sqrt(50) ? 10 : error >= Math.sqrt(10) ? 5 : error >= Math.SQRT2 ? 2 : 1);
  const out: number[] = [];
  // Work in whole steps so 0.1 + 0.2 never shows as 0.30000000000000004.
  for (let i = Math.ceil(lo / step); i <= Math.floor(hi / step); i++) out.push(i >= 0 && step < 1 ? +(i * step).toFixed(12) : i * step);
  return out;
}

/** The battery level over the day as [minute, % of capacity] at every segment boundary, from the model's timeline. */
export function socSeries(day: DayResult): [number, number][] {
  const segs = day.segments;
  if (!segs.length) return [];
  const pct = (kWh: number) => (day.capacity_kWh > 0 ? (kWh / day.capacity_kWh) * 100 : 0);
  return [[segs[0].t0, pct(segs[0].soc0_kWh)], ...segs.map((s): [number, number] => [s.t1, pct(s.soc1_kWh)])];
}

/**
 * Rush hours as spans for the chart's amber bands: from the first rush round trip's departure to the departure
 * after the last one, so the short rush-hour stops fall inside the band.
 */
export function rushSpans(rows: readonly ScheduleRow[]): { from: number; to: number }[] {
  const spans: { from: number; to: number }[] = [];
  rows.forEach((r, i) => {
    if (!r.rush) return;
    const to = rows[i + 1]?.departThyboron ?? r.arriveThyboron;
    const last = spans.at(-1);
    if (last && i > 0 && rows[i - 1].rush) last.to = to;
    else spans.push({ from: r.departThyboron, to });
  });
  return spans;
}
