<!--
  "Battery over the day" as a printable poster figure: 841 × 594 mm (A1 landscape), the width of an A0 portrait poster.
  Not linked from the sheets. It takes the scenario from the address like the main page (the Share link works here),
  and Print (or headless Chrome's --print-to-pdf) gives a vector PDF at exactly 841 × 594 mm.
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import { base } from '$app/paths';
  import { app } from '$lib/app/state.svelte';
  import { decodeState, scenariosFromUrl } from '$lib/app/url';
  import { lowestLine, num } from '$lib/app/format';
  import { UI_DAY_TYPES, WEATHER } from '$lib/model/defaults';
  import { POSTER, posterChart } from '$lib/ui/chart/poster';

  onMount(() => app.load(scenariosFromUrl(decodeState(location.search))));

  const b = $derived(app.b);
  const c = $derived(posterChart(app.dayB, app.rowsB, b));
  const dayLabel = $derived(UI_DAY_TYPES.find((d) => d.id === b.dayType)?.label.toLowerCase() ?? '');
  const subtitle = $derived(`Thyborøn – Agger · ${dayLabel}, ${WEATHER[b.weather].label.toLowerCase()}`);
  const scenario = $derived(`${b.batteryModules} battery modules · ${num(b.batteryCapacity_kWh)} kWh · ${b.charger_kW} kW charger at Thyborøn · ${num(b.cruiseSpeed_kn, 1)} knots`);
  const path = $derived(c.series.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(2)},${y.toFixed(2)}`).join(''));
  const area = $derived(c.series.length ? `${path}L${c.series.at(-1)![0].toFixed(2)},${c.plot.b}L${c.series[0][0].toFixed(2)},${c.plot.b}Z` : '');
</script>

<svelte:head>
  <title>Battery over the day · poster figure</title>
</svelte:head>

<svg class="poster" viewBox="0 0 {POSTER.w} {POSTER.h}" role="img" aria-label="Battery over the day, in percent of capacity, for {subtitle}">
  <rect width={POSTER.w} height={POSTER.h} fill="var(--paper)" />
  <rect x="8" y="8" width={POSTER.w - 16} height={POSTER.h - 16} fill="none" stroke="var(--ink)" stroke-width="1" />
  <rect x="11.5" y="11.5" width={POSTER.w - 23} height={POSTER.h - 23} fill="none" stroke="var(--ink)" stroke-width="0.4" />

  <text class="h1" x="30" y="56">Battery over the day</text>
  <text class="sub" x="30" y="82"><tspan class="strong">M/F Kanalen</tspan> · {subtitle}</text>
  <text class="sub dim" x="30" y="100">{scenario}</text>
  <text class="low" x={POSTER.w - 30} y="56" text-anchor="end">{lowestLine(app.rowsB)}</text>

  {#each c.bands as band, i (i)}
    <rect x={band.x} y={c.plot.t} width={band.w} height={c.plot.b - c.plot.t} fill="rgb(232 131 58 / 0.13)" />
    <text class="rush" x={band.x + 3} y={c.plot.t + 11}>RUSH HOURS</text>
  {/each}

  {#each c.yTicks as t (t.label)}
    <line x1={c.plot.l} x2={c.plot.r} y1={t.y} y2={t.y} stroke="var(--hair)" stroke-width="0.35" />
    <text class="tick" x={c.plot.l - 5} y={t.y} dy="0.34em" text-anchor="end">{t.label}</text>
  {/each}

  <path d={area} fill="var(--charge-tint)" opacity="0.75" />
  <path d={path} fill="none" stroke="var(--charge)" stroke-width="1.5" stroke-linejoin="round" />

  {#each c.hlines as l (l.kind)}
    <line x1={c.plot.l} x2={c.plot.r} y1={l.y} y2={l.y} stroke={l.kind === 'max' ? 'var(--ink-2)' : 'var(--red)'} stroke-width="0.6" stroke-dasharray="3 2.4" />
    <text class="hl" x={c.plot.r - 3} y={l.y} dy="-0.5em" text-anchor="end" fill={l.kind === 'max' ? 'var(--ink-2)' : 'var(--red)'}>{l.label}</text>
  {/each}

  <line x1={c.plot.l} x2={c.plot.r} y1={c.plot.b} y2={c.plot.b} stroke="var(--ink)" stroke-width="0.8" />
  <line x1={c.plot.l} x2={c.plot.l} y1={c.plot.t} y2={c.plot.b} stroke="var(--ink)" stroke-width="0.8" />
  {#each c.xTicks as t (t.label)}
    <line x1={t.x} x2={t.x} y1={c.plot.b} y2={c.plot.b + 3} stroke="var(--ink)" stroke-width="0.8" />
    <text class="tick" x={t.x} y={c.plot.b + 13} text-anchor="middle">{t.label}</text>
  {/each}
  <text class="axis" transform="translate(36 {(c.plot.t + c.plot.b) / 2}) rotate(-90)" text-anchor="middle">BATTERY CHARGE, % OF CAPACITY</text>

  {#if c.marker}
    <circle cx={c.marker.x} cy={c.marker.y} r="2.4" fill="var(--paper)" stroke="var(--ink)" stroke-width="0.9" />
    <text class="mark" x={c.marker.x} y={c.marker.y + 14} text-anchor="middle">{c.marker.label}</text>
  {/if}

  <text class="foot" x="30" y={POSTER.h - 24}>Prototype by DTU Innovation Pilot group 15 for Lemvig Kommune · estimates, not official figures.</text>
</svg>

<!-- The verdict banner as a picture to copy (right-click, Copy image) or download. A snapshot of the starting scenario; not printed. -->
<section class="banner">
  <img src="{base}/poster/runs-100-percent-on-battery.png" alt="Runs 100 % on battery. All 30 crossings, 0 litres of diesel today." width="1310" height="350" />
  <a href="{base}/poster/runs-100-percent-on-battery.png" download>Download PNG</a>
  <img class="second" src="{base}/poster/todays-ferry-4-percent-on-battery.png" alt="Today's ferry: runs 4 % on battery. Diesel generators run from 06:23, about 544 litres over 30 crossings." width="1435" height="350" />
  <a href="{base}/poster/todays-ferry-4-percent-on-battery.png" download>Download PNG</a>
</section>

<style>
  .banner {
    padding: 24px;
    background: #fff;
    font-family: var(--text);
  }

  .banner img {
    display: block;
    width: 655px;
    max-width: 100%;
    height: auto;
    margin-bottom: 8px;
  }

  .banner img.second {
    width: 717px;
    margin-top: 24px;
  }

  .banner a {
    color: var(--sea);
  }

  @media print {
    .banner {
      display: none;
    }
  }

  @page {
    size: 841mm 594mm;
    margin: 0;
  }

  :global(html),
  :global(body) {
    height: auto;
    overflow: auto;
    background: #fff;
  }

  @media print {
    svg.poster {
      width: 841mm;
      height: 594mm;
    }
  }

  svg.poster {
    display: block;
    width: 100%;
    height: auto;
    font-family: var(--text);
    font-variant-numeric: tabular-nums;
  }

  .h1 {
    font-size: 26px;
    font-weight: 600;
    letter-spacing: -0.01em;
    fill: var(--ink);
  }

  .sub {
    font-size: 9.5px;
    fill: var(--ink-2);
  }

  .sub.dim {
    font-size: 8.5px;
  }

  .strong {
    font-weight: 600;
    fill: var(--ink);
  }

  .low {
    font-size: 9px;
    font-weight: 600;
    fill: var(--ink);
  }

  .tick {
    font-size: 8px;
    fill: var(--ink-2);
  }

  .rush,
  .axis {
    font-family: var(--label);
    font-weight: 600;
    letter-spacing: 0.07em;
    font-size: 6.5px;
    fill: #a9531b;
  }

  .axis {
    fill: var(--ink-2);
    font-size: 6.5px;
  }

  .hl {
    font-size: 7px;
    font-weight: 500;
  }

  .mark {
    font-size: 9.5px;
    font-weight: 600;
    fill: var(--ink);
    paint-order: stroke;
    stroke: var(--paper);
    stroke-width: 2px;
  }

  .foot {
    font-size: 5.2px;
    fill: var(--ink);
    font-weight: 500;
  }
</style>
