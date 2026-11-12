/**
 * Which map style to draw: the Open Waters sea chart when it loads, otherwise OpenFreeMap positron
 * with the OpenSeaMap seamarks on top (spec §8). A failing map must never break the sheet.
 */

/** The Open Waters Seamap style: depth shading, contours, soundings, buoys and lights (spec §8). */
export const SEA_CHART_STYLE = 'https://tiles.openwaters.io/seamap/style.json';

/** The fallback: OpenFreeMap positron restyled to the drawing palette, plus the OpenSeaMap seamark raster. */
export const FALLBACK = {
  base: 'https://tiles.openfreemap.org/styles/positron',
  seamarks: 'https://tiles.openseamap.org/seamark/{z}/{x}/{y}.png'
} as const;

export type ResolvedStyle = { kind: 'seachart' | 'fallback'; style: string | object };

/** How long the sea chart's style may take before the fallback is used. */
const STYLE_TIMEOUT_MS = 6000;

/** True for something shaped like a MapLibre style (version 8, sources and layers). */
export function isStyle(x: unknown): x is { version: 8; sources: object; layers: unknown[] } {
  if (!x || typeof x !== 'object') return false;
  const s = x as Record<string, unknown>;
  return s.version === 8 && !!s.sources && typeof s.sources === 'object' && Array.isArray(s.layers);
}

/**
 * Fetches the sea chart's style. Network errors, non-200 answers, bad JSON and JSON that is not a style
 * all give the fallback. A style MapLibre later rejects is switched to the fallback by the component.
 */
export async function resolveStyle(fetchFn: typeof fetch): Promise<ResolvedStyle> {
  const fallback: ResolvedStyle = { kind: 'fallback', style: FALLBACK.base };
  try {
    const signal = typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal ? AbortSignal.timeout(STYLE_TIMEOUT_MS) : undefined;
    const res = await fetchFn(SEA_CHART_STYLE, { signal });
    if (!res.ok) return fallback;
    const json: unknown = await res.json();
    return isStyle(json) ? { kind: 'seachart', style: json } : fallback;
  } catch {
    return fallback;
  }
}

/** Paint overrides that put positron in the drawing's palette (as in `reference-ga.html`). */
export function paletteFor(layer: { id: string; type: string }): [string, string][] {
  const { id, type } = layer;
  if (type === 'background') return [['background-color', '#F8F9F7']];
  if (type === 'fill') return [['fill-color', id.includes('water') ? '#DCEBF0' : '#EEF2F0']];
  if (type === 'line') return [['line-color', id.includes('water') ? '#B9D4DE' : '#D3DCE0']];
  if (type === 'symbol') return [['text-color', '#3F5868'], ['text-halo-color', '#F8F9F7']];
  return [];
}
