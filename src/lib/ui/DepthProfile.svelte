<!--
  The seabed along the route against Kanalen's draught (spec §8), on the shared LineChart: water down to the
  chart's seabed, the draught and the 2.40 m limit, stretches with less than 1 m under the keel in amber, and the
  ferry where the clock says it is. Depths come from the sea chart only; when they can't be read, it says so.
-->
<script lang="ts">
  import { num } from '$lib/app/format';
  import { allUnknown, shallowest, shallowStretches, type DepthSample } from '$lib/map/depth';
  import LineChart, { type Band, type Series } from './chart/LineChart.svelte';
  import { ticks } from './chart/scale';

  interface Props {
    /** undefined while the chart is being read; null when it can't be read here. */
    samples: DepthSample[] | null | undefined;
    draught_m: number;
    maxDraught_m: number;
    /** 0 = Thyborøn berth, 1 = Agger. */
    position: number;
    length_m: number;
  }

  let { samples, draught_m, maxDraught_m, position, length_m }: Props = $props();

  /** Under-keel margin that marks a stretch as shallow. */
  const MARGIN_M = 1;

  const known = $derived(samples && !allUnknown(samples) ? samples : null);
  const low = $derived(known ? shallowest(known) : null);
  const deepest = $derived(known ? Math.max(...known.map((s) => s.depth_m ?? 0)) : 0);
  const floor = $derived(Math.max(6, Math.ceil((deepest + 1) / 2) * 2));
  const km = (m: number) => `${num(m / 1000, 1)} km`;

  const series: Series[] = $derived.by(() => {
    if (!known) return [];
    // The sea surface first: the cursor's dot sits on it. No water fill, so the amber shallow bands show.
    const out: Series[] = [{ points: [[0, 0], [length_m, 0]], stroke: 'var(--sea)' }];
    let run: [number, number][] = [];
    const flush = () => {
      if (run.length) out.push({ points: run, stroke: 'var(--ink)', fill: '#E4E7E1' });
      run = [];
    };
    for (const s of known) {
      if (s.depth_m === null) flush();
      else run.push([s.dist_m, -s.depth_m]);
    }
    flush();
    return out;
  });

  const bands: Band[] = $derived.by(() => {
    if (!known) return [];
    const half = known.length > 1 ? known[1].dist_m / 2 : 0;
    return shallowStretches(known, draught_m, MARGIN_M).map((s, i) => ({
      from: Math.max(0, s.from_m - half),
      to: Math.min(length_m, s.to_m + half),
      label: i === 0 ? `Under ${MARGIN_M} m below the keel` : '',
      fill: 'rgb(232 131 58 / 0.2)'
    }));
  });

  function depthAt(d: number): string {
    if (!known) return '';
    const s = known.reduce((a, b) => (Math.abs(b.dist_m - d) < Math.abs(a.dist_m - d) ? b : a));
    return s.depth_m === null ? `${km(d)} · depth not readable here` : `${km(d)} · ${num(s.depth_m, 1)} m chart depth`;
  }
</script>

<div class="depth">
  <div class="cap">
    <h2 class="lbl">Depth along the route</h2>
    <span class="caption">Approximate chart depth, not corrected for water level</span>
    {#if low}
      <span class="facts">shallowest {num(low.depth_m, 1)} m at {km(low.dist_m)} · draught {num(draught_m, 3)} m · limit {num(maxDraught_m, 2)} m</span>
    {/if}
  </div>
  <div class="plot">
    {#if samples === undefined}
      <p class="state">Reading the chart's seabed…</p>
    {:else if !known}
      <p class="state">Depth profile unavailable – the chart's seabed data could not be read here</p>
    {:else}
      <LineChart
        label="Chart depth along the route, Thyborøn to Agger"
        {series}
        {bands}
        x={{ min: 0, max: length_m, ticks: ticks(0, length_m, 6), format: km }}
        y={{ min: -floor, max: 0, ticks: ticks(-floor, 0, 4), format: (v) => `${num(-v)} m` }}
        hlines={[
          { y: -maxDraught_m, label: '', stroke: 'var(--red)' },
          { y: -draught_m, label: `Draught ${num(draught_m, 3)} m · limit ${num(maxDraught_m, 2)} m (red)`, stroke: 'var(--ink)', dash: '6 3' }
        ]}
        cursor={Math.min(1, Math.max(0, position)) * length_m}
        cursorLabel="Kanalen"
        tooltip={depthAt}
      />
      <span class="end left lbl">Thyborøn</span>
      <span class="end right lbl">Agger</span>
    {/if}
  </div>
</div>

<style>
  .depth {
    position: absolute;
    inset: 0;
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
  }

  .cap {
    display: flex;
    align-items: baseline;
    gap: 0.875rem;
    padding: 0.5625rem 0.875rem 0;
    white-space: nowrap;
  }

  .cap h2 {
    margin: 0;
    font-size: 0.875rem;
    letter-spacing: 0.08em;
    color: var(--ink);
  }

  .caption {
    font-size: 0.8125rem;
    font-style: italic;
    color: var(--ink-2);
  }

  .facts {
    margin-left: auto;
    font-size: 0.8125rem;
    color: var(--ink-2);
    font-variant-numeric: tabular-nums;
  }

  .plot {
    position: relative;
    min-height: 0;
    margin: 0.25rem 0.875rem 0.5rem;
  }

  .plot :global(.chart) {
    position: absolute;
    inset: 0;
  }

  .state {
    margin: 0;
    padding-top: 1.5rem;
    text-align: center;
    font-size: 0.875rem;
    color: var(--ink-2);
  }

  .end {
    position: absolute;
    bottom: 1.625rem;
    font-size: 0.6875rem;
    letter-spacing: 0.07em;
    color: var(--ink-2);
    pointer-events: none;
  }

  .left {
    left: 2.25rem;
  }

  .right {
    right: 0.75rem;
  }
</style>
