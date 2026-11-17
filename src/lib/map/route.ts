/**
 * The crossing as sailed: OpenStreetMap way 27832399, "Thyborøn-Agger Færgefart" (spec §8).
 * Kanalen is double-ended and never turns, so position 0 is always the Thyborøn berth and 1 Agger.
 */

/** [lng, lat] of OSM way 27832399, verbatim from spec §8. Thyborøn berth first, Agger last. */
export const ROUTE: [number, number][] = [
  [8.22492, 56.68448],
  [8.23273, 56.68353],
  [8.23337, 56.68356],
  [8.23397, 56.68371],
  [8.23478, 56.68409],
  [8.23699, 56.68544],
  [8.24758, 56.69804],
  [8.24869, 56.69926],
  [8.24869, 56.6998],
  [8.24847, 56.70027],
  [8.24797, 56.70108],
  [8.24729, 56.70174],
  [8.24726, 56.70177]
];

const R_EARTH_M = 6371008.8;
const rad = (d: number) => (d * Math.PI) / 180;

/** Great-circle distance between two [lng, lat] points, in metres. */
export function distance_m(a: [number, number], b: [number, number]): number {
  const dLat = rad(b[1] - a[1]);
  const dLng = rad(b[0] - a[0]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(dLng / 2) ** 2;
  return 2 * R_EARTH_M * Math.asin(Math.sqrt(h));
}

/** Cumulative distance at each point of a line, starting at 0. */
export function cumulative_m(line: [number, number][]): number[] {
  const out = [0];
  for (let i = 1; i < line.length; i++) out.push(out[i - 1] + distance_m(line[i - 1], line[i]));
  return out;
}

const CUM = cumulative_m(ROUTE);

/**
 * The ROUTE point where the ferry leaves Thyborøn harbour: the route's first leg runs east along the harbour basin
 * (points 0–5, about 0.8 km) and turns north-east into open water at point 5 (8.23699, 56.68544).
 */
export const HARBOUR_EXIT_POINT = 5;

/** Distance along the route, in metres, at which it leaves Thyborøn harbour (the turn at `HARBOUR_EXIT_POINT`). */
export function harbourExit_m(): number {
  return CUM[HARBOUR_EXIT_POINT];
}

/** Length of the route in metres (about 2.9 km). */
export function routeLength_m(): number {
  return CUM[CUM.length - 1];
}

/** The segment that holds a distance along the route, and how far into it (0–1). */
function locate(dist: number): { i: number; f: number } {
  const total = routeLength_m();
  const d = Math.min(Math.max(dist, 0), total);
  let i = 0;
  while (i < CUM.length - 2 && CUM[i + 1] < d) i++;
  const len = CUM[i + 1] - CUM[i];
  return { i, f: len > 0 ? (d - CUM[i]) / len : 0 };
}

/** The point at a position along the route, linear by distance: 0 = Thyborøn berth, 1 = Agger. Clamped to 0–1. */
export function pointAt(position: number): [number, number] {
  if (!(position > 0)) return ROUTE[0];
  if (position >= 1) return ROUTE[ROUTE.length - 1];
  const { i, f } = locate(position * routeLength_m());
  const [a, b] = [ROUTE[i], ROUTE[i + 1]];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
}

/** Compass bearing (degrees, 0–360, 0 = north) of the leg at a position, sailing Thyborøn → Agger. */
export function bearingAt(position: number): number {
  const p = Math.min(Math.max(Number.isFinite(position) ? position : 0, 0), 1);
  const { i } = locate(p * routeLength_m());
  const [a, b] = [ROUTE[i], ROUTE[i + 1]];
  const y = Math.sin(rad(b[0] - a[0])) * Math.cos(rad(b[1]));
  const x = Math.cos(rad(a[1])) * Math.sin(rad(b[1])) - Math.sin(rad(a[1])) * Math.cos(rad(b[1])) * Math.cos(rad(b[0] - a[0]));
  const deg = (Math.atan2(y, x) * 180) / Math.PI;
  return (deg + 360) % 360;
}

/**
 * Projects [lng, lat] into a w × h box with `pad` on every side, north up, keeping the route's shape
 * (longitude shrunk by cos(latitude)). Used by the static "Map unavailable" drawing.
 */
export function fitToBox(w: number, h: number, pad: number, line: [number, number][] = ROUTE): (p: [number, number]) => [number, number] {
  const k = Math.cos(rad(line.reduce((s, p) => s + p[1], 0) / line.length));
  const xs = line.map((p) => p[0] * k);
  const ys = line.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const s = Math.min((w - 2 * pad) / (x1 - x0 || 1), (h - 2 * pad) / (y1 - y0 || 1));
  const ox = (w - (x1 - x0) * s) / 2;
  const oy = (h - (y1 - y0) * s) / 2;
  return ([lng, lat]) => [ox + (lng * k - x0) * s, h - oy - (lat - y0) * s];
}
