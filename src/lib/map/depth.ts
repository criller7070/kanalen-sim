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

/**
 * How far from each berth, along the route, the chart's seabed data is too coarse to read: it shows 0.5–1.5 m at the
 * Thyborøn berth, where Kanalen lies every day at 2.2 m draught. The profile greys these stretches out and no
 * depth inside them counts (the user decided this on 2026-11-17; there is no under-keel margin rule).
 */
export const BERTH_ZONE_M = 300;

/** The berth and approach stretches at both ends of a route of this length. They never overlap on a short route. */
export function berthZones(length_m: number): { from_m: number; to_m: number }[] {
  const zone = Math.min(BERTH_ZONE_M, length_m / 2);
  return [
    { from_m: 0, to_m: zone },
    { from_m: length_m - zone, to_m: length_m }
  ];
}

/** True when this distance along the route lies in a berth and approach zone. */
export function inBerthZone(dist_m: number, length_m: number): boolean {
  return dist_m <= BERTH_ZONE_M || dist_m >= length_m - BERTH_ZONE_M;
}

/** The samples outside the berth zones: the only ones whose depth is information. */
export function openWater(samples: DepthSample[], length_m: number): DepthSample[] {
  return samples.filter((s) => !inBerthZone(s.dist_m, length_m));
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
