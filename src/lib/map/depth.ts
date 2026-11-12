/**
 * The seabed along the route (spec §8): sampled from the sea chart's elevation data, against Kanalen's draught.
 * Approximate chart depth, not corrected for water level. A depth that can't be read stays null; never invent one.
 */
import { cumulative_m } from './route';

export type DepthSample = { dist_m: number; depth_m: number | null };

/** The point at a distance along a line, linear between its points. */
function along(line: [number, number][], cum: number[], d: number): [number, number] {
  let i = 0;
  while (i < cum.length - 2 && cum[i + 1] < d) i++;
  const len = cum[i + 1] - cum[i];
  const f = len > 0 ? Math.min(1, Math.max(0, (d - cum[i]) / len)) : 0;
  const [a, b] = [line[i], line[i + 1]];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
}

/**
 * `n` samples evenly spaced along the route, first berth to last. `query` gives the depth (metres, positive
 * downward) at a point, or null when it can't be read; null stays null.
 */
export function sampleDepths(route: [number, number][], n: number, query: (lngLat: [number, number]) => number | null): DepthSample[] {
  if (route.length < 2 || n < 1) return [];
  const cum = cumulative_m(route);
  const total = cum[cum.length - 1];
  return Array.from({ length: n }, (_, k) => {
    const dist_m = n === 1 ? 0 : (total * k) / (n - 1);
    const depth = query(k === 0 ? route[0] : along(route, cum, dist_m));
    return { dist_m, depth_m: depth === null || !Number.isFinite(depth) ? null : depth };
  });
}

/** Stretches where the chart depth is less than the draught plus `margin_m` under the keel. Unknown depths break a stretch. */
export function shallowStretches(samples: DepthSample[], draught_m: number, margin_m = 1): { from_m: number; to_m: number }[] {
  const out: { from_m: number; to_m: number }[] = [];
  let open: { from_m: number; to_m: number } | null = null;
  for (const s of samples) {
    if (s.depth_m !== null && s.depth_m < draught_m + margin_m) {
      if (open) open.to_m = s.dist_m;
      else out.push((open = { from_m: s.dist_m, to_m: s.dist_m }));
    } else open = null;
  }
  return out;
}

/** True when no sample has a depth: the profile shows its "unavailable" state. */
export function allUnknown(samples: DepthSample[]): boolean {
  return samples.every((s) => s.depth_m === null);
}

/**
 * Chart elevation (metres, negative below sea level) as a depth. At or above sea level the elevation model sees
 * land or a quay, so there is no water depth to read there: null.
 */
export function depthFromElevation(elevation_m: number | null): number | null {
  return elevation_m === null || !Number.isFinite(elevation_m) || elevation_m >= 0 ? null : -elevation_m;
}

/** The known sample with the least depth, or null when no depth is known. */
export function shallowest(samples: DepthSample[]): { dist_m: number; depth_m: number } | null {
  let best: { dist_m: number; depth_m: number } | null = null;
  for (const s of samples) if (s.depth_m !== null && (!best || s.depth_m < best.depth_m)) best = { dist_m: s.dist_m, depth_m: s.depth_m };
  return best;
}
