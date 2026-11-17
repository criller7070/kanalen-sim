<!--
  The Route sheet's chart (spec §8): the Open Waters sea chart (or positron with OpenSeaMap seamarks when it
  can't load), the route, the Thyborøn charger and the ferry where the clock says it is, labelled with its speed,
  battery and the energy used this crossing. On the sea chart it also reads the seabed along the route for the
  depth profile, from the chart's own elevation data. Without WebGL or offline it draws the route as plain SVG (`RouteFallback`) and says so; the sheet carries on.
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import 'maplibre-gl/dist/maplibre-gl.css';
  import type { Map as MlMap, Marker, StyleSpecification } from 'maplibre-gl';
  import { bearingAt, pointAt, ROUTE } from '$lib/map/route';
  import { FALLBACK, paletteFor, resolveStyle } from '$lib/map/style';
  import { loadMapLibre, MAP_LOAD_TIMEOUT_MS } from '$lib/map/maplibre';
  import RouteFallback from './RouteFallback.svelte';
  import { allUnknown, depthFromElevation, sampleDepths, type DepthSample } from '$lib/map/depth';

  interface Props {
    position: number;
    charging: boolean;
    label: string;
    /** The seabed along the route once read; null when it can't be read here (fallback map, no data). */
    ondepths?: (samples: DepthSample[] | null) => void;
  }

  let { position, charging, label, ondepths }: Props = $props();

  /** Samples along the 2.9 km route: one about every 50 m. */
  const DEPTH_SAMPLES = 60;
  /** The DEM source in the Open Waters style. */
  const DEM = 'seascape-dem';
  const CHARGER: [number, number] = [8.2249, 56.6845];
  const BOUNDS: [[number, number], [number, number]] = [
    [8.214, 56.6805],
    [8.258, 56.704]
  ];

  let box: HTMLDivElement;
  let status = $state<'loading' | 'ready' | 'unavailable'>('loading');
  let kind = $state<'seachart' | 'fallback'>('seachart');
  let ferry: Marker | null = null;
  let ferryEl: HTMLDivElement | null = null;
  let chargerEl: HTMLDivElement | null = null;

  function el(html: string): HTMLDivElement {
    const d = document.createElement('div');
    d.innerHTML = html;
    return d;
  }

  onMount(() => {
    let dead = false;
    let map: MlMap | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const unavailable = () => {
      if (dead) return;
      clearTimeout(timer);
      status = 'unavailable';
      map?.remove();
      map = null;
      ondepths?.(null);
    };

    async function open(style: string | object, as: 'seachart' | 'fallback') {
      const ml = await loadMapLibre();
      if (dead) return;
      kind = as;
      map?.remove();
      const m = (map = new ml.Map({
        container: box,
        style: style as string | StyleSpecification,
        bounds: BOUNDS,
        fitBoundsOptions: { padding: 24 },
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
        attributionControl: { compact: true },
        canvasContextAttributes: { preserveDrawingBuffer: true }
      }));
      m.touchZoomRotate.disableRotation();
      m.addControl(new ml.NavigationControl({ showCompass: false }), 'top-right');
      m.addControl(new ml.ScaleControl({ maxWidth: 120, unit: 'metric' }), 'bottom-left');
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (map !== m) return;
        if (as === 'seachart') open(FALLBACK.base, 'fallback').catch(unavailable);
        else unavailable();
      }, MAP_LOAD_TIMEOUT_MS);

      let loaded = false;
      m.on('error', () => {
        if (loaded || dead || map !== m) return;
        // Several errors can arrive before the map loads; act on the first only.
        loaded = true;
        // The sea chart failed (validation, its tiles): the fallback; the fallback failed: nothing.
        if (as === 'seachart') open(FALLBACK.base, 'fallback').catch(unavailable);
        else unavailable();
      });

      m.on('load', () => {
        if (dead || map !== m) return;
        loaded = true;
        clearTimeout(timer);
        if (as === 'fallback') {
          for (const l of m.getStyle().layers) {
            for (const [prop, value] of paletteFor(l)) {
              try {
                m.setPaintProperty(l.id, prop as Parameters<MlMap['setPaintProperty']>[1], value);
              } catch {
                // A layer that doesn't take this paint keeps its own.
              }
            }
          }
          m.addSource('seamarks', { type: 'raster', tiles: [FALLBACK.seamarks], tileSize: 256, attribution: '© OpenSeaMap contributors' });
          m.addLayer({ id: 'seamarks', type: 'raster', source: 'seamarks' });
        }
        m.addSource('kanalen-route', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: ROUTE } } });
        m.addLayer({ id: 'kanalen-route', type: 'line', source: 'kanalen-route', paint: { 'line-color': '#0B2A3C', 'line-width': 2.5, 'line-dasharray': [3, 2] } });

        chargerEl = el(
          `<div class="rm-label rm-charger"><svg width="18" height="18" viewBox="0 0 16 16"><circle cx="8" cy="8" r="7"/><path d="M9 3 L5 9 L8 9 L7 13 L11 7 L8 7 Z"/></svg>Thyborøn · charger</div>`
        );
        new ml.Marker({ element: chargerEl, anchor: 'right', offset: [-8, -16] }).setLngLat(CHARGER).addTo(m);
        new ml.Marker({ element: el(`<div class="rm-label rm-place">Agger</div>`), anchor: 'bottom', offset: [0, -10] }).setLngLat(ROUTE[ROUTE.length - 1]).addTo(m);
        ferryEl = el(
          `<div class="rm-ferry"><svg width="34" height="14" viewBox="0 0 30 12"><rect x="1" y="1" width="28" height="10" rx="4"/><rect class="deck" x="11" y="3.5" width="8" height="5"/></svg><span></span></div>`
        );
        ferry = new ml.Marker({ element: ferryEl, anchor: 'center' }).setLngLat(pointAt(position)).addTo(m);
        status = 'ready';
        if (as === 'seachart') readDepths(m);
        else ondepths?.(null);
      });
    }

    /** Depth from the chart's seabed elevation, through MapLibre's terrain on the DEM source (spec §8). */
    function readDepths(m: MlMap) {
      if (!m.getSource(DEM)) {
        ondepths?.(null);
        return;
      }
      m.setTerrain({ source: DEM, exaggeration: 1 });
      // Read once the elevation tiles are in; if none answered yet, try once more at the next idle.
      let tries = 0;
      const read = () => {
        if (dead || map !== m) return;
        const samples = sampleDepths(ROUTE, DEPTH_SAMPLES, (p) => depthFromElevation(m.queryTerrainElevation(p)));
        if (allUnknown(samples) && ++tries < 2) {
          m.once('idle', read);
          m.triggerRepaint();
          return;
        }
        ondepths?.(samples);
      };
      m.once('idle', read);
    }

    (async () => {
      try {
        await loadMapLibre();
        if (dead) return;
        const r = await resolveStyle(fetch);
        await open(r.style, r.kind);
      } catch {
        unavailable();
      }
    })();

    return () => {
      dead = true;
      clearTimeout(timer);
      map?.remove();
      map = null;
    };
  });

  // The ferry follows the clock and lies along its leg; double-ended, it never turns round.
  $effect(() => {
    if (status !== 'ready' || !ferry || !ferryEl) return;
    ferry.setLngLat(pointAt(position));
    const svg = ferryEl.querySelector('svg');
    if (svg) svg.style.transform = `rotate(${bearingAt(position) - 90}deg)`;
    const span = ferryEl.querySelector('span');
    if (span) span.textContent = label;
  });

  $effect(() => {
    if (status !== 'ready' || !chargerEl) return;
    chargerEl.querySelector('.rm-charger')?.classList.toggle('on', charging);
  });
</script>

<div class="routemap" data-status={status} data-kind={kind}>
  <div class="map" bind:this={box} class:hidden={status === 'unavailable'}></div>
  {#if status === 'unavailable'}
    <RouteFallback {position} {charging} {label} w={1800} h={560} font={16} />
    <p class="unavailable">Map unavailable – the chart could not be loaded here (offline, or no WebGL). The route is drawn without it.</p>
  {:else if status === 'ready' && kind === 'fallback'}
    <p class="kind">Sea chart unavailable · OpenFreeMap with OpenSeaMap seamarks</p>
  {/if}
</div>

<style>
  .routemap {
    position: absolute;
    inset: 0;
    background: var(--sea-tint);
  }

  .map {
    position: absolute;
    inset: 0;
  }

  .map.hidden {
    display: none;
  }

  .unavailable {
    position: absolute;
    right: 0.75rem;
    bottom: 0.5rem;
    margin: 0;
    padding: 0.125rem 0.5rem;
    font-size: 0.75rem;
    color: var(--ink-2);
    background: rgb(248 249 247 / 0.9);
    white-space: nowrap;
  }

  .kind {
    position: absolute;
    left: 50%;
    top: 0.5rem;
    transform: translateX(-50%);
    z-index: 1;
    margin: 0;
    padding: 0.125rem 0.375rem;
    font-size: 0.75rem;
    color: var(--ink-2);
    background: rgb(248 249 247 / 0.9);
  }

  .routemap :global(.maplibregl-ctrl-attrib) {
    font: 0.6875rem Barlow, sans-serif;
  }

  .routemap :global(.maplibregl-ctrl-scale) {
    font: 600 0.75rem 'Barlow Semi Condensed', sans-serif;
    border-color: var(--ink);
    color: var(--ink);
    background: rgb(248 249 247 / 0.9);
  }

  .routemap :global(.rm-label) {
    display: flex;
    align-items: center;
    gap: 0.375rem;
    padding: 0.125rem 0.375rem;
    font: 600 0.875rem 'Barlow Semi Condensed', sans-serif;
    letter-spacing: 0.07em;
    text-transform: uppercase;
    color: var(--ink);
    background: rgb(248 249 247 / 0.88);
    white-space: nowrap;
    pointer-events: none;
  }

  .routemap :global(.rm-charger circle) {
    fill: var(--paper);
    stroke: var(--charge);
    stroke-width: 1.5;
  }

  .routemap :global(.rm-charger path) {
    fill: var(--charge);
  }

  .routemap :global(.rm-charger.on circle) {
    fill: var(--charge);
  }

  .routemap :global(.rm-charger.on path) {
    fill: #fff;
  }

  .routemap :global(.rm-ferry) {
    position: relative;
    width: 34px;
    height: 14px;
    pointer-events: none;
  }

  .routemap :global(.rm-ferry svg) {
    display: block;
    transform-origin: 50% 50%;
  }

  .routemap :global(.rm-ferry rect) {
    fill: var(--ink);
  }

  .routemap :global(.rm-ferry .deck) {
    fill: var(--paper);
  }

  .routemap :global(.rm-ferry span) {
    position: absolute;
    left: 2.75rem;
    top: 50%;
    transform: translateY(-50%);
    padding: 0.1875rem 0.5rem;
    font: 600 0.875rem Barlow, sans-serif;
    font-variant-numeric: tabular-nums;
    color: var(--on-ink);
    background: var(--ink-2);
    white-space: nowrap;
  }
</style>
