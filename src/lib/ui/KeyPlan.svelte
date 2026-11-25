<!--
  The key plan: a small map of Thyborøn Kanal in the drawing's palette with the route, the ferry where the
  clock says it is, and the Thyborøn charger. Clicking it opens the Route sheet. Positron first, the sea chart
  if OpenFreeMap is blocked. Without WebGL, offline, or when both fail, it draws the route as plain SVG with "Map unavailable"; the rest of the sheet is unaffected.
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import 'maplibre-gl/dist/maplibre-gl.css';
  import type { Map as MlMap, Marker, StyleSpecification } from 'maplibre-gl';
  import { bearingAt, pointAt, ROUTE } from '$lib/map/route';
  import { FALLBACK, paletteFor, resolveStyle } from '$lib/map/style';
  import { loadMapLibre, MAP_LOAD_TIMEOUT_MS } from '$lib/map/maplibre';
  import RouteFallback from './RouteFallback.svelte';

  let { position, charging, onopen }: { position: number; charging: boolean; onopen?: () => void } = $props();

  /** The view of the reference: Thyborøn harbour to Agger. */
  const BOUNDS: [[number, number], [number, number]] = [
    [8.212, 56.679],
    [8.262, 56.706]
  ];
  const CHARGER: [number, number] = [8.2249, 56.6845];
  const AGGER_LABEL: [number, number] = [8.2475, 56.7022];

  let box: HTMLDivElement;
  let status = $state<'loading' | 'ready' | 'unavailable'>('loading');
  let map: MlMap | null = null;
  let ferry: Marker | null = null;
  let chargerEl: HTMLDivElement | null = null;

  function el(html: string): HTMLDivElement {
    const d = document.createElement('div');
    d.innerHTML = html;
    return d;
  }

  onMount(() => {
    let dead = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const fail = () => {
      if (dead || status === 'ready') return;
      status = 'unavailable';
      clearTimeout(timer);
      map?.remove();
      map = null;
    };

    // Positron in the drawing's palette first; if OpenFreeMap is blocked or down (an ad blocker gives
    // ERR_BLOCKED_BY_CLIENT), the sea chart, unpainted, so the key plan isn't empty while another service works.
    async function open(style: string | object, as: 'seachart' | 'fallback') {
      let ml: Awaited<ReturnType<typeof loadMapLibre>>;
      let m: MlMap;
      try {
        ml = await loadMapLibre();
        if (dead) return;
        map?.remove();
        m = map = new ml.Map({
          container: box,
          style: style as string | StyleSpecification,
          bounds: BOUNDS,
          fitBoundsOptions: { padding: 12 },
          interactive: false,
          attributionControl: { compact: true },
          canvasContextAttributes: { preserveDrawingBuffer: true }
        });
      } catch {
        // No WebGL, or MapLibre didn't load.
        fail();
        return;
      }
      const giveUp = async () => {
        if (as === 'seachart') return fail();
        const r = await resolveStyle(fetch);
        if (dead || map !== m) return;
        if (r.kind === 'seachart') await open(r.style, 'seachart');
        else fail();
      };
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (map === m && status !== 'ready') giveUp();
      }, MAP_LOAD_TIMEOUT_MS);
      let settled = false;
      m.on('error', () => {
        // Several errors can arrive before the map loads; act on the first only.
        if (settled || dead || map !== m || status === 'ready') return;
        settled = true;
        giveUp();
      });
      m.addControl(new ml.ScaleControl({ maxWidth: 80, unit: 'metric' }), 'bottom-left');
      m.on('load', () => {
        if (dead || map !== m) return;
        settled = true;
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
        }
        m.addSource('route', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: ROUTE } } });
        m.addLayer({ id: 'route', type: 'line', source: 'route', paint: { 'line-color': '#0B2A3C', 'line-width': 2, 'line-dasharray': [3, 2] } });
        chargerEl = el(
          `<div class="kp-label kp-charger"><svg width="16" height="16" viewBox="0 0 16 16"><circle cx="8" cy="8" r="7"/><path d="M9 3 L5 9 L8 9 L7 13 L11 7 L8 7 Z"/></svg>Thyborøn · charger</div>`
        );
        new ml.Marker({ element: chargerEl, anchor: 'right', offset: [-6, -14] }).setLngLat(CHARGER).addTo(m);
        new ml.Marker({ element: el(`<div class="kp-label">Agger</div>`), anchor: 'bottom' }).setLngLat(AGGER_LABEL).addTo(m);
        ferry = new ml.Marker({
          element: el(`<svg class="kp-ferry" width="30" height="12" viewBox="0 0 30 12"><rect x="1" y="1" width="28" height="10" rx="4"/><rect class="deck" x="11" y="3.5" width="8" height="5"/></svg>`),
          rotationAlignment: 'map'
        })
          .setLngLat(pointAt(position))
          .setRotation(bearingAt(position) - 90)
          .addTo(m);
        status = 'ready';
      });
    }

    (async () => {
      try {
        await open(FALLBACK.base, 'fallback');
      } catch {
        fail();
      }
    })();

    return () => {
      dead = true;
      clearTimeout(timer);
      map?.remove();
      map = null;
    };
  });

  // The ferry follows the clock. Kanalen is double-ended, so it lies along the leg and never turns round.
  $effect(() => {
    if (status !== 'ready' || !ferry) return;
    ferry.setLngLat(pointAt(position)).setRotation(bearingAt(position) - 90);
  });

  $effect(() => {
    if (status !== 'ready' || !chargerEl) return;
    chargerEl.querySelector('.kp-charger')?.classList.toggle('on', charging);
  });

  function onkey(e: KeyboardEvent) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      e.stopPropagation();
      onopen?.();
    }
  }
</script>

<div
  class="keyplan"
  data-status={status}
  role="link"
  tabindex="0"
  aria-label="Key plan: Thyborøn – Agger. Opens the Route sheet"
  title="Open the Route sheet"
  onclick={() => onopen?.()}
  onkeydown={onkey}
>
  <div class="map" bind:this={box} class:hidden={status === 'unavailable'}></div>
  {#if status === 'unavailable'}
    <RouteFallback {position} {charging} />
    <p class="note">Map unavailable</p>
  {/if}
</div>

<style>
  .keyplan {
    position: absolute;
    inset: 0;
    cursor: pointer;
    background: var(--sea-tint);
  }

  .keyplan:focus-visible {
    outline: 2px solid var(--sea);
    outline-offset: 2px;
  }

  .map {
    position: absolute;
    inset: 0;
  }

  .map.hidden {
    display: none;
  }

  .note {
    position: absolute;
    right: 0.5rem;
    bottom: 0.375rem;
    margin: 0;
    font-size: 0.75rem;
    color: var(--ink-2);
  }

  /* MapLibre's own elements, restyled to the drawing. */
  .keyplan :global(.maplibregl-canvas) {
    cursor: pointer;
  }

  .keyplan :global(.maplibregl-ctrl-attrib) {
    font: 0.6875rem Barlow, sans-serif;
    background: rgb(248 249 247 / 0.85);
  }

  .keyplan :global(.maplibregl-ctrl-scale) {
    font: 600 0.6875rem 'Barlow Semi Condensed', sans-serif;
    border-color: var(--ink);
    color: var(--ink);
    background: rgb(248 249 247 / 0.9);
  }

  .keyplan :global(.kp-label) {
    display: flex;
    align-items: center;
    gap: 0.3125rem;
    font: 600 0.75rem 'Barlow Semi Condensed', sans-serif;
    letter-spacing: 0.07em;
    text-transform: uppercase;
    color: var(--ink);
    white-space: nowrap;
    pointer-events: none;
  }

  .keyplan :global(.kp-charger circle) {
    fill: var(--paper);
    stroke: var(--charge);
    stroke-width: 1.5;
    transition: fill var(--motion);
  }

  .keyplan :global(.kp-charger path) {
    fill: var(--charge);
    transition: fill var(--motion);
  }

  .keyplan :global(.kp-charger.on circle) {
    fill: var(--charge);
  }

  .keyplan :global(.kp-charger.on path) {
    fill: #fff;
  }

  .keyplan :global(.kp-ferry) {
    display: block;
    pointer-events: none;
  }

  .keyplan :global(.kp-ferry rect) {
    fill: var(--ink);
  }

  .keyplan :global(.kp-ferry .deck) {
    fill: var(--paper);
  }
</style>
