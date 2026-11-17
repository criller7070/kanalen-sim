<!--
  The seabed along the route against Kanalen's draught (spec §8), on the shared LineChart: the chart's seabed, the
  draught and the 2.40 m limit, and the ferry where the clock says it is. The first and last BERTH_ZONE_M are greyed
  out: the chart's data is too coarse at the berths to be information. Depths come from the sea chart only; when they
  can't be read, it says so.
-->
<script lang="ts">
  import { num } from '$lib/app/format';
  import { allUnknown, berthZones, inBerthZone, openWater, type DepthSample } from '$lib/map/depth';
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

  const BERTH_LABEL = 'Berth and approach – chart data too coarse here';

  const known = $derived(samples && !allUnknown(samples) ? samples : null);
  const open = $derived(known ? openWater(known, length_m) : []);
  const deepest = $derived(Math.max(0, ...open.map((s) => s.depth_m ?? 0)));
  const floor = $derived(Math.max(6, Math.ceil((deepest + 1) / 2) * 2));
  const km = (m: number) => `${num(m / 1000, 1)} km`;

  const series: Series[] = $derived.by(() => {
    if (!known) return [];
    // The sea surface first: the cursor's dot sits on it.
    const out: Series[] = [{ points: [[0, 0], [length_m, 0]], stroke: 'var(--sea)' }];
    // The seabed in three kinds of stretch: the berth zones in pale grey, open water in ink with the seabed filled.
    let run: [number, number][] = [];
    let berth = false;
    const flush = () => {
      if (run.length > 1) out.push(berth ? { points: run, stroke: 'var(--hair)' } : { points: run, stroke: 'var(--ink)', fill: '#E4E7E1' });
      run = [];
    };
    for (const s of known) {
      if (s.depth_m === null) flush();
      else {
        const b = inBerthZone(s.dist_m, length_m);
        // Neighbouring runs share their boundary sample so the line stays unbroken.
        if (run.length && b !== berth) {
          const last = run.at(-1)!;
          flush();
          run = [last];
        }
        berth = b;
        run.push([s.dist_m, -s.depth_m]);
      }
    }
    flush();
    return out;
  });

  const bands: Band[] = $derived(
    berthZones(length_m).map((z) => ({ from: z.from_m, to: z.to_m, label: BERTH_LABEL, fill: 'rgb(150 156 150 / 0.28)', labelAt: 'bottom', labelFill: 'var(--ink-2)', wrap: true, over: true }))
  );

  /** The draught and limit labels sit over the deepest water, where nothing else is drawn near the 2.2–2.4 m lines. */
  const labelX = $derived(open.reduce((a, s) => ((s.depth_m ?? 0) > (a.depth_m ?? 0) ? s : a), open[0] ?? { dist_m: length_m / 2, depth_m: null }).dist_m + 150);

  function depthAt(d: number): string {
    if (!known) return '';
    const s = known.reduce((a, b) => (Math.abs(b.dist_m - d) < Math.abs(a.dist_m - d) ? b : a));
    if (inBerthZone(s.dist_m, length_m)) return `${km(d)} · berth and approach, chart data too coarse here`;
    return s.depth_m === null ? `${km(d)} · depth not readable here` : `${km(d)} · ${num(s.depth_m, 1)} m chart depth`;
  }
</script>

<div class="depth">
  <div class="cap">
    <h2 class="lbl">Depth along the route</h2>
    <span class="caption">Approximate chart depth, not corrected for water level</span>
    {#if known}
      <span class="facts">draught {num(draught_m, 3)} m · limit {num(maxDraught_m, 2)} m</span>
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
          { y: -draught_m, label: `Draught ${num(draught_m, 3)} m`, stroke: 'var(--ink)', dash: '6 3', labelX },
          { y: -maxDraught_m, label: `Limit ${num(maxDraught_m, 2)} m`, stroke: 'var(--red)', labelX, labelBelow: true }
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
    bottom: 0;
    font-size: 0.6875rem;
    line-height: 1;
    letter-spacing: 0.07em;
    color: var(--ink-2);
    pointer-events: none;
  }

  .left {
    left: 4.75rem;
  }

  .right {
    right: 0.75rem;
  }
</style>
