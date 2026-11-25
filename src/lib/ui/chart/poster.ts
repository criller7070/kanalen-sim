/**
 * "Battery over the day" laid out for a printed poster: an A1-landscape sheet, 841 × 594 mm, so it fills the
 * width of an A0 portrait poster. One user unit is one millimetre, so type sizes are in mm (1 pt ≈ 0.353 mm).
 * Everything comes from the model's timeline, the same as the chart on the sheet (rule 4).
 */
import type { Params } from '$lib/model/defaults';
import type { DayResult } from '$lib/model/day';
import { formatClock, type ScheduleRow } from '$lib/model/schedule';
import { num, windowMarks } from '$lib/app/format';
import { linear, rushSpans, socSeries } from './scale';

/** The sheet and its plot area, in mm. */
export const POSTER = { w: 841, h: 594, plot: { l: 78, r: 805, t: 150, b: 500 } } as const;

export interface PosterChart {
  plot: { l: number; r: number; t: number; b: number };
  series: [number, number][];
  bands: { x: number; w: number }[];
  xTicks: { x: number; label: string }[];
  yTicks: { y: number; label: string }[];
  hlines: { y: number; label: string; kind: 'max' | 'min' }[];
  marker: { x: number; y: number; label: string } | null;
}

/** From the hour before the first departure to the hour after the last arrival, a tick every hour. */
export function posterChart(day: DayResult, rows: readonly ScheduleRow[], p: Pick<Params, 'socMin_pct' | 'socMax_pct'>): PosterChart {
  const { l, r, t, b } = POSTER.plot;
  const first = rows[0]?.departThyboron ?? 360;
  const last = rows.at(-1)?.arriveThyboron ?? 1140;
  const min = Math.floor((first - 10) / 60) * 60;
  const max = Math.ceil((last + 10) / 60) * 60;
  const sx = linear(min, max, l, r);
  const sy = linear(0, 100, b, t);

  const xTicks: PosterChart['xTicks'] = [];
  for (let m = min; m <= max; m += 60) xTicks.push({ x: sx(m), label: formatClock(m) });

  const low = rows.find((row) => row.lowest);
  return {
    plot: { l, r, t, b },
    series: socSeries(day).map(([m, pct]): [number, number] => [sx(m), sy(pct)]),
    bands: rushSpans(rows).map((s) => ({ x: sx(Math.max(s.from, min)), w: sx(Math.min(s.to, max)) - sx(Math.max(s.from, min)) })),
    xTicks,
    yTicks: [0, 50, 100].map((v) => ({ y: sy(v), label: num(v) })),
    hlines: windowMarks(p).map((m) => ({ y: sy(m.pct), label: m.label, kind: m.kind })),
    marker: low ? { x: sx(low.arriveThyboron), y: sy(low.socReturn_pct), label: `${num(low.socReturn_pct)} %` } : null
  };
}
