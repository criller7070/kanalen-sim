<script lang="ts">
  import { app } from '$lib/app/state.svelte';
  import { dayFacts, num } from '$lib/app/format';
  import { encodeState } from '$lib/app/url';
  import { csvSummary, download, scheduleCsv } from '$lib/app/csv';
  import { CHARGER_RANGE, MODULE_RANGE, SPEED_RANGE, UI_DAY_TYPES, WEATHER, WEATHER_IDS } from '$lib/model/defaults';

  const b = $derived(app.b);
  const pos = (x: number, r: { min: number; max: number }) => `${((x - r.min) / (r.max - r.min)) * 100}%`;
  const facts = $derived(dayFacts(app.rowsB));
  /** 60 → "60", 51.3 → "51.3". */
  const kWh = (x: number) => num(x, Number.isInteger(x) ? 0 : 1);

  let copied = $state(false);
  let copiedTimer: ReturnType<typeof setTimeout> | undefined;

  /** The departure schedule and a summary of your scenario, named after its controls. */
  function exportCsv() {
    download(`kanalen-${b.dayType}-${b.weather}-${b.batteryModules}-modules-${b.charger_kW}kW-${num(b.cruiseSpeed_kn, 1)}kn.csv`, scheduleCsv(app.rowsB, csvSummary(b, app.verdictB, app.dayB, app.economyB)));
  }

  async function share() {
    try {
      // Built from the state, not `location.href`: the address bar lags a change by the URL debounce.
      const q = encodeState(app.url);
      await navigator.clipboard.writeText(location.origin + location.pathname + (q ? `?${q}` : ''));
      copied = true;
      clearTimeout(copiedTimer);
      copiedTimer = setTimeout(() => (copied = false), 2000);
    } catch {
      // No clipboard (e.g. not a secure context): the address bar already holds the link.
    }
  }
</script>

<div class="tb">
  <p class="facts">{facts}</p>

  <div class="cell">
    <div>
      <div class="k lbl">Battery</div>
      <div class="v">{b.batteryModules} <small>modules · {num(b.batteryCapacity_kWh)} kWh</small></div>
    </div>
    <div>
      <input
        type="range"
        min={MODULE_RANGE.min}
        max={MODULE_RANGE.max}
        step="1"
        value={b.batteryModules}
        style:--p={pos(b.batteryModules, MODULE_RANGE)}
        aria-label="Battery modules"
        aria-valuetext="{b.batteryModules} modules, {num(b.batteryCapacity_kWh)} kWh"
        oninput={(e) => app.set('modules', e.currentTarget.valueAsNumber)}
      />
      <div class="ticks"><span>{MODULE_RANGE.min}</span><span>{MODULE_RANGE.max}</span></div>
    </div>
  </div>

  <div class="cell">
    <div>
      <div class="k lbl">Charger at Thyborøn</div>
      <div class="v">{b.charger_kW} <small>kW</small></div>
    </div>
    <div>
      <input
        type="range"
        min={CHARGER_RANGE.min}
        max={CHARGER_RANGE.max}
        step="50"
        value={b.charger_kW}
        style:--p={pos(b.charger_kW, CHARGER_RANGE)}
        aria-label="Charger power at Thyborøn"
        aria-valuetext="{b.charger_kW} kW"
        oninput={(e) => app.set('charger', e.currentTarget.valueAsNumber)}
      />
      <div class="ticks"><span>{CHARGER_RANGE.min}</span><span>{CHARGER_RANGE.max}</span></div>
    </div>
  </div>

  <div class="cell">
    <div>
      <div class="k lbl">Speed</div>
      <div class="v">{num(b.cruiseSpeed_kn, 1)} <small>knots · {num(app.crossingB.time_min, 1)} min</small></div>
    </div>
    <div>
      <input
        type="range"
        min={SPEED_RANGE.min}
        max={SPEED_RANGE.max}
        step="0.5"
        value={b.cruiseSpeed_kn}
        style:--p={pos(b.cruiseSpeed_kn, SPEED_RANGE)}
        aria-label="Sailing speed"
        aria-valuetext="{num(b.cruiseSpeed_kn, 1)} knots"
        oninput={(e) => app.set('speed', e.currentTarget.valueAsNumber)}
      />
      <div class="ticks"><span>{SPEED_RANGE.min}</span><span>{SPEED_RANGE.max}</span></div>
    </div>
  </div>

  <div class="cell">
    <div>
      <div class="k lbl">Day</div>
      <div class="v sm">
        {UI_DAY_TYPES.find((d) => d.id === b.dayType)?.label} <small>{app.dayB.totals.trips} round trips</small>
      </div>
    </div>
    <div class="seg" role="group" aria-label="Type of day">
      {#each UI_DAY_TYPES as d (d.id)}
        <button type="button" aria-pressed={b.dayType === d.id} onclick={() => app.set('dayType', d.id)}>{d.label}</button>
      {/each}
    </div>
  </div>

  <div class="cell">
    <div>
      <div class="k lbl">Weather</div>
      <div class="v sm">
        {WEATHER[b.weather].label} <small>{kWh(WEATHER[b.weather].crossing_kWh)} kWh</small><sup class="ref">1</sup>
      </div>
    </div>
    <div class="seg" role="group" aria-label="Weather">
      {#each WEATHER_IDS as w (w)}
        <button type="button" aria-pressed={b.weather === w} onclick={() => app.set('weather', w)}>{WEATHER[w].label}</button>
      {/each}
    </div>
  </div>

  <div class="foot">
    <button type="button" class="toggle" aria-pressed={app.compare} onclick={() => app.toggleCompare()}><i></i>Compare with Today</button>
    <div class="tools">
      <button type="button" class="link" onclick={() => app.reset()}>Reset</button>
      <button type="button" class="link" onclick={share}>{copied ? 'Link copied' : 'Share link'}</button>
      <button type="button" class="link" onclick={exportCsv} title="The departure schedule as a spreadsheet file">Export CSV</button>
    </div>
  </div>
</div>

<style>
  .tb {
    display: flex;
    flex-direction: column;
    flex: 1;
    min-height: 0;
  }

  .facts {
    margin: 0;
    padding: 0.5rem 1rem;
    font-size: 0.8125rem;
    color: var(--ink-2);
    border-bottom: 1px solid var(--hair);
  }

  .cell {
    flex: 1 1 auto;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 0.625rem;
    min-width: 0;
    padding: 0.875rem 1rem 0.75rem;
    border-bottom: 1px solid var(--hair);
  }

  .foot {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.75rem;
    padding: 0.875rem 1rem 1rem;
    border-top: 1px solid var(--ink);
  }

  .tools {
    display: flex;
    gap: 1rem;
  }

  .k {
    font-size: 0.78rem;
    letter-spacing: 0.08em;
    color: var(--ink-2);
  }

  .v {
    font-weight: 600;
    font-size: 1.875rem;
    line-height: 1.05;
    margin-top: 0.125rem;
    white-space: nowrap;
  }

  .v.sm {
    font-size: 1.375rem;
  }

  .v small {
    font-size: 0.9375rem;
    font-weight: 500;
    color: var(--ink-2);
  }

  .ref {
    font: 600 0.625rem/1 var(--label);
    color: var(--sea);
    margin-left: 0.15rem;
  }

  .link {
    font: 600 0.78rem/1 var(--label);
    letter-spacing: 0.07em;
    text-transform: uppercase;
    color: var(--ink-2);
    background: none;
    border: 0;
    padding: 0.25rem 0;
    cursor: pointer;
    border-bottom: 1px solid transparent;
    transition:
      color var(--motion),
      border-color var(--motion);
  }

  .link:hover:not(:disabled) {
    color: var(--ink);
    border-bottom-color: var(--ink);
  }

  .link:disabled {
    color: var(--hair);
    cursor: default;
  }

  .toggle {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font: 600 0.8125rem/1 var(--label);
    letter-spacing: 0.07em;
    text-transform: uppercase;
    background: none;
    border: 1px solid var(--ink);
    padding: 0.35rem 0.625rem;
    color: var(--ink);
    cursor: pointer;
    transition:
      background-color var(--motion),
      color var(--motion);
  }

  .toggle i {
    width: 1.625rem;
    height: 0.875rem;
    border: 1px solid currentColor;
    position: relative;
  }

  .toggle i::after {
    content: '';
    position: absolute;
    left: 2px;
    top: 2px;
    width: 0.5rem;
    height: calc(100% - 4px);
    background: currentColor;
    transition: left var(--motion);
  }

  .toggle[aria-pressed='true'] {
    background: var(--ink);
    color: var(--on-ink);
  }

  .toggle[aria-pressed='true'] i::after {
    left: calc(100% - 2px - 0.5rem);
  }

  .toggle:hover:not([aria-pressed='true']) {
    background: var(--paper-2);
  }

  input[type='range'] {
    -webkit-appearance: none;
    appearance: none;
    width: 100%;
    height: 1.125rem;
    background: transparent;
    margin: 0.625rem 0 0;
    cursor: pointer;
  }

  input[type='range']::-webkit-slider-runnable-track {
    height: 2px;
    background:
      linear-gradient(var(--ink), var(--ink)) 0 / var(--p, 50%) 100% no-repeat,
      var(--hair);
  }

  input[type='range']::-webkit-slider-thumb {
    -webkit-appearance: none;
    width: 0.75rem;
    height: 1rem;
    margin-top: -0.45rem;
    background: var(--ink);
    clip-path: polygon(50% 100%, 0 0, 100% 0);
  }

  input[type='range']::-moz-range-track {
    height: 2px;
    background: var(--hair);
  }

  input[type='range']::-moz-range-progress {
    height: 2px;
    background: var(--ink);
  }

  input[type='range']::-moz-range-thumb {
    width: 0.75rem;
    height: 1rem;
    border: 0;
    border-radius: 0;
    background: var(--ink);
    clip-path: polygon(50% 100%, 0 0, 100% 0);
  }

  input[type='range']:focus-visible {
    outline: 2px solid var(--sea);
    outline-offset: 3px;
  }

  .ticks {
    display: flex;
    justify-content: space-between;
    font-size: 0.75rem;
    color: var(--ink-2);
    margin-top: 0.0625rem;
  }

  .seg {
    display: flex;
    flex-wrap: wrap;
    border: 1px solid var(--ink);
    margin-top: 0.375rem;
    overflow: hidden;
  }

  .seg button {
    flex: 1 0 33%;
    font: 600 0.8125rem/1.1 var(--label);
    letter-spacing: 0.06em;
    text-transform: uppercase;
    background: none;
    border: 0;
    border-left: 1px solid var(--ink);
    border-top: 1px solid var(--ink);
    margin-top: -1px;
    padding: 0.45rem 0.25rem;
    color: var(--ink);
    cursor: pointer;
    transition:
      background-color var(--motion),
      color var(--motion);
  }

  .seg button:nth-child(3n + 1) {
    border-left: 0;
  }

  .seg button[aria-pressed='true'] {
    background: var(--ink);
    color: var(--on-ink);
  }

  .seg button:hover:not([aria-pressed='true']) {
    background: var(--paper-2);
  }

  .seg button:focus-visible {
    outline-offset: -4px;
  }
</style>
