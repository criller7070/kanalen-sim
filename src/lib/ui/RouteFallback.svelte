<!--
  The route as plain SVG, for when there is no map (offline, no WebGL): the route, the berths and the ferry at
  `pointAt(position)`. Shared by the key plan and the Route sheet, so both read the same clock. `label` is the
  Route sheet's tag beside the ferry (speed, battery).
-->
<script lang="ts">
  import { fitToBox, pointAt, ROUTE } from '$lib/map/route';

  interface Props {
    position: number;
    charging: boolean;
    /** The drawing's own units; the SVG scales to its box. */
    w?: number;
    h?: number;
    /** Label size in drawing units. */
    font?: number;
    label?: string;
  }

  let { position, charging, w = 300, h = 160, font = 11, label = '' }: Props = $props();

  const fit = $derived(fitToBox(w, h, Math.round(font * 2.2)));
  const path = $derived(
    ROUTE.map((p, i) => {
      const [x, y] = fit(p);
      return `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
    }).join(' ')
  );
  const here = $derived(fit(pointAt(position)));
  const [thyboron, agger] = $derived([fit(ROUTE[0]), fit(ROUTE[ROUTE.length - 1])]);
  const r = $derived(font * 0.45);
  const tagW = $derived(label.length * font * 0.55 + font);
</script>

<svg class="fallback" viewBox="0 0 {w} {h}" preserveAspectRatio="xMidYMid meet" aria-hidden="true" style:--font="{font}px">
  <path d={path} fill="none" stroke="var(--ink)" stroke-width={font * 0.18} stroke-dasharray="{font * 0.55} {font * 0.36}" />
  <circle cx={thyboron[0]} cy={thyboron[1]} r={r} fill={charging ? 'var(--charge)' : 'var(--paper)'} stroke="var(--charge)" stroke-width="1.5" />
  <circle cx={here[0]} cy={here[1]} r={r * 0.8} fill="var(--ink)" />
  <!-- With the ferry's tag on the right of the route, the berth's name goes to the left of it. -->
  <text x={label ? thyboron[0] - font * 1 : thyboron[0]} y={label ? thyboron[1] + font * 0.35 : thyboron[1] + font * 1.7} text-anchor={label ? 'end' : 'middle'} class="lbl">Thyborøn · charger</text>
  <text x={agger[0]} y={agger[1] - font * 0.8} text-anchor="middle" class="lbl">Agger</text>
  {#if label}
    <g transform="translate({here[0] + font * 1.2},{here[1]})">
      <rect x="0" y={-font * 0.85} width={tagW} height={font * 1.7} fill="var(--ink-2)" />
      <text x={font * 0.5} y={font * 0.35} class="tag">{label}</text>
    </g>
  {/if}
</svg>

<style>
  .fallback {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    background: var(--paper);
  }

  text {
    font-family: 'Barlow Semi Condensed', sans-serif;
    font-weight: 600;
    font-size: var(--font);
    letter-spacing: 0.07em;
    text-transform: uppercase;
    fill: var(--ink);
  }

  text.tag {
    font-family: Barlow, sans-serif;
    text-transform: none;
    letter-spacing: 0;
    fill: var(--on-ink);
    font-variant-numeric: tabular-nums;
  }
</style>
