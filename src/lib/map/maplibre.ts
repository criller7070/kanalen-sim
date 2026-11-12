/**
 * Loads MapLibre GL JS in the browser only (it needs `window` and WebGL, so never at build time).
 * 6.x is ESM-only and starts its tile workers from a separate module, which Vite serves through `?url`.
 */
import type * as MapLibre from 'maplibre-gl';

let loading: Promise<typeof MapLibre> | null = null;

/** MapLibre, imported once; rejects when the import fails, and the caller shows its fallback. */
export function loadMapLibre(): Promise<typeof MapLibre> {
  loading ??= (async () => {
    const [ml, worker] = await Promise.all([import('maplibre-gl'), import('maplibre-gl/dist/maplibre-gl-worker.mjs?url')]);
    ml.setWorkerUrl(worker.default);
    return ml;
  })();
  loading.catch(() => (loading = null));
  return loading;
}

/** How long a map may take to load its style before the sheet gives up and shows the fallback. */
export const MAP_LOAD_TIMEOUT_MS = 15000;
