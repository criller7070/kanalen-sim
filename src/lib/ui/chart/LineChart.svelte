<!--
  A line chart in the drawing's language: hairline grid, navy axes, amber bands, a "now" cursor.
  SVG in pixel units, sized to its box by bind:clientWidth/clientHeight (a ResizeObserver), so text is never
  stretched: never preserveAspectRatio="none". Sizes come from the root font size (1rem = 1/100 of the sheet).
-->
<script lang="ts" module>
  export interface Series {
    points: [number, number][];
    stroke: string;
    fill?: string;
    dash?: string;
  }
  export interface Axis {
    min: number;
    max: number;
    ticks: number[];
    format: (v: number) => string;
  }
  export interface Band {
    from: number;
    to: number;
    label: string;
    fill: string;
    /** Where the label sits; the top is where the cursor's label is too. */
    labelAt?: 'top' | 'bottom';
    /** Label colour; amber by default, for the rush and late bands. */
    labelFill?: string;
    /** Draw the band over the lines (tinting them) instead of behind them. */
    over?: boolean;
    /** Break the label into lines that fit the band, instead of hanging it out of the band. */
    wrap?: boolean;
  }
  export interface HLine {
    y: number;
    label: string;
    stroke: string;
    dash?: string;
    /** The x the label's right end sits at (the chart's right edge by default). */
    labelX?: number;
    /** Put the label under the line instead of above it, so two close lines don't print over each other. */
    labelBelow?: boolean;
  }
  export interface Marker {
    x: number;
    y: number;
    label: string;
  }
</script>

<script lang="ts">
  import { linear, spansOverlap, wrapLabel } from './scale';

  interface Props {
    series: Series[];
    x: Axis;
    y: Axis;
    bands?: Band[];
    hlines?: HLine[];
    marker?: Marker;
    cursor?: number;
    /** Text beside the cursor, e.g. "08:45 · 81 %". */
    cursorLabel?: string;
    onpick?: (x: number) => void;
    /** Hover text for a moment on the x axis; without it the tooltip shows x and y. */
    tooltip?: (x: number) => string;
    /** Accessible name; the chart is a slider over x when `onpick` is set. */
    label: string;
    /** Step for the arrow keys, in x units. */
    step?: number;
  }

  let { series, x, y, bands = [], hlines = [], marker, cursor, cursorLabel, onpick, tooltip, label, step = 5 }: Props = $props();

  const uid = $props.id();
  let w = $state(0);
  let h = $state(0);
  let hover = $state<number | null>(null);

  /** px per rem, re-read whenever the box resizes (the sheet scales with the window). */
  const rem = $derived(w > 0 && typeof document !== 'undefined' ? parseFloat(getComputedStyle(document.documentElement).fontSize) || 16 : 16);
  /** A four-character label ('1000') needs a wider left margin than the usual two or three. */
  const yWide = $derived(Math.max(0, ...y.ticks.map((v) => y.format(v).length)) >= 4);
  const m = $derived({ l: (yWide ? 2.25 : 1.75) * rem, r: 0.5 * rem, t: 0.5 * rem, b: 1.125 * rem });
  const sx = $derived(linear(x.min, x.max, m.l, Math.max(m.l, w - m.r)));
  const sy = $derived(linear(y.min, y.max, Math.max(m.t, h - m.b), m.t));
  const toX = $derived(linear(m.l, Math.max(m.l + 1, w - m.r), x.min, x.max));
  const clamp = (v: number) => Math.min(x.max, Math.max(x.min, v));

  const line = (pts: [number, number][]) => pts.map(([a, b], i) => `${i ? 'L' : 'M'}${sx(a).toFixed(1)},${sy(b).toFixed(1)}`).join('');
  const area = (pts: [number, number][]) =>
    pts.length ? `${line(pts)}L${sx(pts.at(-1)![0]).toFixed(1)},${sy(y.min).toFixed(1)}L${sx(pts[0][0]).toFixed(1)},${sy(y.min).toFixed(1)}Z` : '';

  function at(e: PointerEvent): number | null {
    const box = (e.currentTarget as SVGElement).getBoundingClientRect();
    const px = e.clientX - box.left;
    return px < m.l - 2 || px > w - m.r + 2 ? null : clamp(toX(px));
  }

  /** The y of the first series at x, linear between its points, for the default tooltip. */
  function yAt(v: number): number | null {
    const pts = series[0]?.points ?? [];
    for (let i = 1; i < pts.length; i++) {
      if (pts[i][0] >= v) {
        const [x0, y0] = pts[i - 1];
        const [x1, y1] = pts[i];
        return x1 === x0 ? y1 : y0 + ((v - x0) / (x1 - x0)) * (y1 - y0);
      }
    }
    return null;
  }

  /** A band's label: its lines, and where it prints (start of the band if it fits, else hanging left from its right edge). */
  function bandLabel(b: Band) {
    const bx0 = sx(Math.max(b.from, x.min));
    const bx1 = sx(Math.min(b.to, x.max));
    const lines = b.wrap ? wrapLabel(b.label, Math.max(8, Math.floor((bx1 - bx0 - 0.5 * rem) / (0.42 * rem)))) : [b.label];
    const width = Math.max(0, ...lines.map((t) => t.length)) * 0.5 * rem;
    const fits = width <= bx1 - bx0;
    const ax = fits ? bx0 + 0.25 * rem : bx1 - 0.25 * rem;
    return { lines, fits, ax, span: (fits ? [ax, ax + width] : [ax - width, ax]) as [number, number] };
  }

  /** How many lines the cursor's label drops, so it doesn't print over a band's label at the top (the "RUSH" tag). */
  const cursorDrop = $derived.by(() => {
    if (cursor === undefined || !cursorLabel) return 0;
    const cx = sx(cursor);
    const len = cursorLabel.length * 0.5 * rem;
    const span: [number, number] = cx < w * 0.7 ? [cx + 0.375 * rem, cx + 0.375 * rem + len] : [cx - 0.375 * rem - len, cx - 0.375 * rem];
    let drop = 0;
    for (const b of bands) {
      if (b.labelAt === 'bottom') continue;
      const l = bandLabel(b);
      if (spansOverlap(span, l.span, 0.25 * rem)) drop = Math.max(drop, l.lines.length);
    }
    return drop;
  });

  const tip = $derived(hover === null ? '' : tooltip ? tooltip(hover) : `${x.format(hover)} · ${y.format(yAt(hover) ?? 0)}`);

  function key(e: KeyboardEvent) {
    if (!onpick || cursor === undefined) return;
    const d = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? step : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -step : 0;
    if (e.key === 'Home') onpick(x.min);
    else if (e.key === 'End') onpick(x.max);
    else if (d) onpick(clamp(cursor + d));
    else return;
    e.preventDefault();
    e.stopPropagation();
  }
</script>

<div class="chart" bind:clientWidth={w} bind:clientHeight={h}>
  {#if w > 0 && h > 0}
    <svg
      width={w}
      height={h}
      viewBox="0 0 {w} {h}"
      role="slider"
      tabindex={onpick ? 0 : -1}
      aria-label={label}
      aria-valuemin={x.min}
      aria-valuemax={x.max}
      aria-valuenow={cursor ?? x.min}
      aria-valuetext={cursor === undefined ? undefined : cursorLabel}
      class:pick={!!onpick}
      onpointermove={(e) => (hover = at(e))}
      onpointerleave={() => (hover = null)}
      onclick={(e) => {
        const v = at(e as unknown as PointerEvent);
        if (v !== null) onpick?.(v);
      }}
      onkeydown={key}
    >
      <defs>
        <clipPath id="{uid}-plot"><rect x={m.l} y={m.t - 2} width={Math.max(0, w - m.l - m.r)} height={Math.max(0, h - m.t - m.b + 2)} /></clipPath>
      </defs>

      {#each bands as b, i (i)}
        {#if !b.over}
          <rect class="band" x={sx(Math.max(b.from, x.min))} y={m.t} width={Math.max(0, sx(Math.min(b.to, x.max)) - sx(Math.max(b.from, x.min)))} height={Math.max(0, sy(y.min) - m.t)} fill={b.fill} />
        {/if}
      {/each}

      {#each y.ticks as v (v)}
        <line class="grid" x1={m.l} x2={w - m.r} y1={sy(v)} y2={sy(v)} />
        <text class="ytick" x={m.l - 0.375 * rem} y={sy(v)} dy="0.32em">{y.format(v)}</text>
      {/each}

      <g clip-path="url(#{uid}-plot)">
        {#each series as s, i (i)}
          {#if s.fill}<path d={area(s.points)} fill={s.fill} stroke="none" />{/if}
          <path d={line(s.points)} fill="none" stroke={s.stroke} stroke-width="1.75" stroke-dasharray={s.dash} stroke-linejoin="round" />
        {/each}
      </g>

      {#each bands as b, i (i)}
        {#if b.over}
          <rect class="band" x={sx(Math.max(b.from, x.min))} y={m.t} width={Math.max(0, sx(Math.min(b.to, x.max)) - sx(Math.max(b.from, x.min)))} height={Math.max(0, sy(y.min) - m.t)} fill={b.fill} />
        {/if}
      {/each}

      {#each bands as b, i (i)}
        <!-- A label wider than its band hangs left from the band's right edge instead of running out of the chart; a wrapping one breaks into lines instead. -->
        {@const l = bandLabel(b)}
        {@const y0 = b.labelAt === 'bottom' ? sy(y.min) - 0.375 * rem - (l.lines.length - 1) * 0.8 * rem : m.t + 0.75 * rem}
        <text class="band-l lbl" style:fill={b.labelFill} text-anchor={l.fits ? 'start' : 'end'} x={l.ax} y={y0}>
          {#each l.lines as t, k (k)}<tspan x={l.ax} dy={k === 0 ? 0 : 0.8 * rem}>{t}</tspan>{/each}
        </text>
      {/each}

      {#each hlines as l (l.y)}
        <line x1={m.l} x2={w - m.r} y1={sy(l.y)} y2={sy(l.y)} stroke={l.stroke} stroke-width="1" stroke-dasharray={l.dash ?? '3 3'} />
        {#if l.label}
          <text class="hl" x={l.labelX === undefined ? w - m.r - 0.25 * rem : sx(l.labelX)} y={l.labelBelow ? sy(l.y) + 0.8 * rem : sy(l.y) - 0.25 * rem} fill={l.stroke}>{l.label}</text>
        {/if}
      {/each}

      <line class="axis" x1={m.l} x2={w - m.r} y1={sy(y.min)} y2={sy(y.min)} />
      <line class="axis" x1={m.l} x2={m.l} y1={m.t} y2={sy(y.min)} />
      {#each x.ticks as v (v)}
        <line class="axis" x1={sx(v)} x2={sx(v)} y1={sy(y.min)} y2={sy(y.min) + 0.25 * rem} />
        <text class="xtick" x={sx(v)} y={h - 0.125 * rem} text-anchor={sx(v) > w - 1.25 * rem ? 'end' : 'middle'}>{x.format(v)}</text>
      {/each}

      {#if marker}
        <circle class="marker" cx={sx(marker.x)} cy={sy(marker.y)} r={0.22 * rem} />
        <text class="marker-l" x={sx(marker.x)} y={sy(marker.y) + 1 * rem} text-anchor={sx(marker.x) > w - 4 * rem ? 'end' : sx(marker.x) < m.l + 4 * rem ? 'start' : 'middle'}>{marker.label}</text>
      {/if}

      {#if hover !== null}
        <line class="hover" x1={sx(hover)} x2={sx(hover)} y1={m.t} y2={sy(y.min)} />
      {/if}

      {#if cursor !== undefined && cursor >= x.min && cursor <= x.max}
        {@const cx = sx(cursor)}
        {@const right = cx < w * 0.7}
        {@const cy = yAt(cursor)}
        <line class="cursor" x1={cx} x2={cx} y1={m.t} y2={sy(y.min)} />
        {#if cursorLabel}
          <text class="cursor-l" x={cx + (right ? 0.375 : -0.375) * rem} y={m.t + (0.75 + cursorDrop * 0.8) * rem} text-anchor={right ? 'start' : 'end'}>{cursorLabel}</text>
        {/if}
        {#if cy !== null}<circle class="dot" cx={cx} cy={sy(cy)} r={0.2 * rem} />{/if}
      {/if}
    </svg>

    {#if hover !== null && tip}
      <div class="tip" style:left="{sx(hover)}px" class:flip={sx(hover) > w * 0.6} role="tooltip">{tip}</div>
    {/if}
  {/if}
</div>

<style>
  .chart {
    position: absolute;
    inset: 0;
    overflow: hidden;
  }

  svg {
    display: block;
    overflow: visible;
    font-family: var(--text);
  }

  svg.pick {
    cursor: crosshair;
  }

  svg:focus-visible {
    outline: 2px solid var(--sea);
    outline-offset: 2px;
  }

  .grid {
    stroke: var(--hair-2);
    stroke-width: 1;
  }

  .axis {
    stroke: var(--ink);
    stroke-width: 1;
  }

  .ytick,
  .xtick {
    font-size: 0.6875rem;
    fill: var(--ink-2);
  }

  .ytick {
    text-anchor: end;
  }

  .band-l {
    font-size: 0.625rem;
    fill: #a9531b;
  }

  .hl {
    font-size: 0.6875rem;
    text-anchor: end;
    paint-order: stroke;
    stroke: var(--paper);
    stroke-width: 3px;
  }

  .marker {
    fill: var(--paper);
    stroke: var(--ink);
    stroke-width: 1.25;
  }

  .marker-l {
    font-size: 0.6875rem;
    font-weight: 600;
    fill: var(--ink);
    paint-order: stroke;
    stroke: var(--paper);
    stroke-width: 3px;
  }

  .hover {
    stroke: var(--ink-2);
    stroke-width: 1;
    stroke-dasharray: 2 2;
  }

  .cursor {
    stroke: var(--ink);
    stroke-width: 1.25;
  }

  .cursor-l {
    font-size: 0.75rem;
    font-weight: 600;
    fill: var(--ink);
    paint-order: stroke;
    stroke: var(--paper);
    stroke-width: 3px;
  }

  .dot {
    fill: var(--ink);
  }

  .tip {
    position: absolute;
    top: 0;
    transform: translateX(0.5rem);
    padding: 0.25rem 0.5rem;
    background: var(--paper);
    border: 1px solid var(--ink);
    font-size: 0.75rem;
    white-space: nowrap;
    pointer-events: none;
    color: var(--ink);
  }

  .tip.flip {
    transform: translateX(calc(-100% - 0.5rem));
  }
</style>
