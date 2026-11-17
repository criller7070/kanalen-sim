/**
 * The seabed along the route (spec §8): sampled from the sea chart's elevation data, against Kanalen's draught.
 * Approximate chart depth, not corrected for water level. A depth that can't be read stays null; never invent one.
 */
import { cumulative_m, harbourExit_m } from './route';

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
 * How far from Agger's berth, along the route, the chart's seabed data is too coarse to read. The profile greys this
 * stretch out and no depth inside it counts (the user decided this on 2026-11-17; there is no under-keel margin rule).
 */
export const BERTH_ZONE_M = 300;

/**
 * The Thyborøn end is greyed out up to where the route leaves the harbour (`route.ts` › `harbourExit_m`, the turn
 * at ROUTE point 5), not for a fixed distance: the route's first leg runs along the dredged harbour basin, where the
 * chart reads 0.5–1.5 m although Kanalen lies there every day at 2.2 m draught.
 */
export const HARBOUR_LABEL = 'Harbour and berth – chart data too coarse here';
/** The label of the Agger end's zone. */
export const BERTH_LABEL = 'Berth and approach – chart data too coarse here';

export type BerthZone = { from_m: number; to_m: number; label: string };

/** The two greyed-out stretches: Thyborøn harbour (up to `harbour_m`) and the last `BERTH_ZONE_M` at Agger. They never overlap. */
export function berthZones(length_m: number, harbour_m: number = harbourExit_m()): BerthZone[] {
  const harbour = Math.min(harbour_m, length_m / 2);
  const agger = Math.min(BERTH_ZONE_M, length_m - harbour);
  return [
    { from_m: 0, to_m: harbour, label: HARBOUR_LABEL },
    { from_m: length_m - agger, to_m: length_m, label: BERTH_LABEL }
  ];
}

/** True when this distance along the route lies in a greyed-out zone. */
export function inBerthZone(dist_m: number, length_m: number, harbour_m: number = harbourExit_m()): boolean {
  return berthZones(length_m, harbour_m).some((z) => dist_m >= z.from_m && dist_m <= z.to_m);
}

/** The samples outside the greyed-out zones: the only ones whose depth is information. */
export function openWater(samples: DepthSample[], length_m: number, harbour_m: number = harbourExit_m()): DepthSample[] {
  return samples.filter((s) => !inBerthZone(s.dist_m, length_m, harbour_m));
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
