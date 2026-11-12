/** Small pieces of the What-if charts, as plain functions so the sheet stays thin and the maths is tested. */
import { ticks } from './scale';

/** The late speeds as one shaded span on the speed axis: half a step either side of the first and last. */
export function lateBand(late: readonly number[], step_kn = 0.5): { from: number; to: number } | null {
  if (!late.length) return null;
  return { from: Math.min(...late) - step_kn / 2, to: Math.max(...late) + step_kn / 2 };
}

/** A y axis from 0 to a round number at or above `max`, with about `count` ticks. */
export function niceAxis(max: number, count: number): { min: number; max: number; ticks: number[] } {
  const roof = Number.isFinite(max) && max > 0 ? max : 1;
  const t = ticks(0, roof, count);
  const step = t.length > 1 ? t[1] - t[0] : roof;
  const top = Math.ceil(roof / step - 1e-9) * step;
  return { min: 0, max: top, ticks: ticks(0, top, count + 1).filter((v) => v <= top + 1e-9) };
}

/** The first charger size at which the battery's C-rate, not the charger, limits charging. */
export function cLimitedFrom(points: readonly { charger_kW: number; cLimited: boolean }[]): number | null {
  return points.find((x) => x.cLimited)?.charger_kW ?? null;
}
