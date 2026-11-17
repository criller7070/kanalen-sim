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

/** Greedy line breaks at spaces; a word longer than `maxChars` stays whole. */
function greedy(words: string[], maxChars: number): string[] {
  const lines: string[] = [];
  for (const word of words) {
    const last = lines.at(-1);
    if (last !== undefined && last.length + 1 + word.length <= maxChars) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}

/**
 * Breaks a label at spaces into lines of at most `maxChars` characters (a word longer than that stays whole), as
 * evenly as the line count allows, so the last line is never a lone word.
 */
export function wrapLabel(text: string, maxChars: number): string[] {
  // A dash stays on the line of the word before it.
  const words = text.replace(/ ([–—-]) /g, ' $1 ').split(' ').filter(Boolean);
  const unglue = (lines: string[]) => lines.map((l) => l.replaceAll(' ', ' '));
  const count = greedy(words, maxChars).length;
  for (let width = Math.max(1, ...words.map((w) => w.length)); width < maxChars; width++) {
    const lines = greedy(words, width);
    if (lines.length === count) return unglue(lines);
  }
  return unglue(greedy(words, maxChars));
}

/** Whether two horizontal spans [from, to] come within `gap` of each other: used to keep two chart labels apart. */
export function spansOverlap(a: [number, number], b: [number, number], gap = 0): boolean {
  return a[0] < b[1] + gap && b[0] < a[1] + gap;
}
