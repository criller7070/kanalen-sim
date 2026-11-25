<!--
  The What if sheet (spec §5): three sweeps around the chosen settings, each with the current setting marked.
  Speed against energy and crossing time; battery size against the day on battery and the weight; charger power
  against the day on battery and the charging power. The charts only read the model's sweeps.
-->
<script lang="ts">
  import { app } from '$lib/app/state.svelte';
  import { num, pct } from '$lib/app/format';
  import { UI_DAY_TYPES, WEATHER, MODULE_RANGE, CHARGER_RANGE, SPEED_RANGE } from '$lib/model/defaults';
  import { speedSweep } from '$lib/model/sailing';
  import { batterySweep, chargerSweep, lateSpeeds, plateau } from '$lib/model/whatif';
  import { charging } from '$lib/model/charging';
  import Sheet from '../Sheet.svelte';
  import Verdict from '../Verdict.svelte';
  import Notes, { type Note } from '../Notes.svelte';
  import LineChart, { type Band, type Series } from '../chart/LineChart.svelte';
  import { cLimitedFrom, lateBand, niceAxis } from '../chart/whatif';

  const b = $derived(app.b);
  const dayLabel = $derived(UI_DAY_TYPES.find((d) => d.id === b.dayType)?.label.toLowerCase() ?? '');
  const subtitle = $derived(`Thyborøn – Agger · ${dayLabel}, ${WEATHER[b.weather].label.toLowerCase()} · around your settings`);

  // --- Speed ---
  const speeds = $derived(speedSweep(b, SPEED_RANGE.min, SPEED_RANGE.max, 0.25));
  const late = $derived(lateSpeeds(b));
  const lateAt = $derived(lateBand(late));
  const lateBands = $derived<Band[]>(lateAt ? [{ ...lateAt, label: 'Late departures', fill: 'rgba(232, 131, 58, 0.13)', labelAt: 'bottom' }] : []);
  const speedX = { min: SPEED_RANGE.min, max: SPEED_RANGE.max, ticks: [2, 4, 6, 8, 10], format: (v: number) => num(v) };
  const energySeries = $derived<Series[]>([{ points: speeds.map((s) => [s.speed_kn, s.energy_kWh]), stroke: 'var(--ink)' }]);
  const timeSeries = $derived<Series[]>([{ points: speeds.map((s) => [s.speed_kn, s.time_min]), stroke: 'var(--sea)' }]);
  const energyY = $derived({ ...niceAxis(Math.max(...speeds.map((s) => s.energy_kWh)), 4), format: (v: number) => num(v) });
  const timeY = $derived({ ...niceAxis(Math.max(...speeds.map((s) => s.time_min)), 4), format: (v: number) => num(v) });
  const lateText = $derived(late.length ? `Up to ${num(Math.max(...late), 1)} kn the ferry can't keep the timetable` : 'The ferry keeps the timetable at every speed');

  // --- Battery ---
  const batteries = $derived(batterySweep(b));
  const batteryPlateau = $derived(plateau(batteries));
  const modulesX = { min: MODULE_RANGE.min, max: MODULE_RANGE.max, ticks: [80, 90, 100, 110, 120], format: (v: number) => num(v) };
  const shareY = { min: 0, max: 100, ticks: [0, 50, 100], format: (v: number) => num(v) };
  const shareSeries = $derived<Series[]>([
    { points: batteries.map((x) => [x.modules, x.electricShare * 100]), stroke: 'var(--charge)' },
    { points: batteries.map((x) => [x.modules, (x.trips > 0 ? x.tripsOnBattery / x.trips : 0) * 100]), stroke: 'var(--ink-2)', dash: '4 3' }
  ]);
  const plateauBands = $derived<Band[]>(
    batteryPlateau
      ? [{ from: batteryPlateau.modules, to: MODULE_RANGE.max, label: 'More battery stops helping here', fill: 'rgba(47, 158, 110, 0.10)', labelAt: 'bottom', labelFill: 'var(--ink-2)' }]
      : []
  );
  const weightSeries = $derived<Series[]>([{ points: batteries.map((x) => [x.modules, x.added_t]), stroke: 'var(--ink)' }]);
  const weightY = $derived({ min: 0, max: b.maxAddedWeight_t * 1.2, ticks: [0, 2, 4, 6], format: (v: number) => num(v) });
  const weightLines = $derived([{ y: b.maxAddedWeight_t, label: `${num(b.maxAddedWeight_t)} t limit`, stroke: 'var(--red)', dash: '5 3' }]);
  const tripsNow = $derived(app.dayB.trips.filter((t) => t.diesel_kWh <= 1e-9).length);
  const overWeight = $derived(batteries.some((x) => !x.withinWeight));

  // --- Charger ---
  const chargers = $derived(chargerSweep(b));
  const limitFrom = $derived(cLimitedFrom(chargers));
  const chargerPlateau = $derived(plateau(chargers));
  const chargerX = { min: CHARGER_RANGE.min, max: CHARGER_RANGE.max, ticks: [100, 250, 500, 750, 1000], format: (v: number) => num(v) };
  const chargerShare = $derived<Series[]>([{ points: chargers.map((x) => [x.charger_kW, x.electricShare * 100]), stroke: 'var(--charge)' }]);
  const limitBands = $derived<Band[]>(
    limitFrom === null
      ? []
      : [{ from: limitFrom - 25, to: CHARGER_RANGE.max, label: 'Battery limit 1.4 C', fill: 'rgba(31, 111, 139, 0.10)', labelAt: 'bottom', labelFill: 'var(--ink-2)' }]
  );
  const powerSeries = $derived<Series[]>([{ points: chargers.map((x) => [x.charger_kW, x.intoBattery_kW]), stroke: 'var(--sea)' }]);
  const powerY = { min: 0, max: 1000, ticks: [0, 500, 1000], format: (v: number) => num(v) };
  const cap_kW = $derived(b.maxC * b.batteryCapacity_kWh);
  const capLines = $derived(cap_kW <= CHARGER_RANGE.max ? [{ y: cap_kW, label: `Battery limit 1.4 C · ${num(cap_kW)} kW`, stroke: 'var(--ink-2)', dash: '5 3' }] : []);
  const chargeNow = $derived(charging(b));

  const noteKeys: Note[] = [
    { n: 1, text: 'Propeller law; the weather sets the power' },
    { n: 2, text: '6 t extra weight: ferry manager, 3 Nov 2026' },
    { n: 3, text: '1.4 C: Corvus product page' }
  ];
</script>

<Sheet title="What if" {subtitle}>
  {#snippet aside()}
    <Verdict v={app.verdictB} todayShare={app.dayToday.totals.electricShare} dieselSavedPerYear_L={app.economyB.dieselAvoided_L} />
  {/snippet}

  <div class="whatif">
    <section aria-labelledby="wi-speed">
      <h2 id="wi-speed" class="lbl">Speed</h2>
      <p class="lead">Slowing down saves energy but lengthens the crossing.</p>
      <p class="now"><b>{num(b.cruiseSpeed_kn, 1)} kn</b> · {num(app.crossingB.energy_kWh)} kWh per crossing · {num(app.crossingB.time_min, 1)} min</p>

      <div class="cap lbl"><span>Energy per crossing, kWh<sup class="ref">1</sup></span></div>
      <div class="plot">
        <LineChart series={energySeries} x={speedX} y={energyY} bands={lateBands} cursor={b.cruiseSpeed_kn} cursorLabel="{num(b.cruiseSpeed_kn, 1)} kn" label="Energy per crossing against speed" />
      </div>
      <div class="cap lbl"><span>Crossing time, min</span></div>
      <div class="plot">
        <LineChart series={timeSeries} x={speedX} y={timeY} bands={lateBands} cursor={b.cruiseSpeed_kn} cursorLabel="{num(b.cruiseSpeed_kn, 1)} kn" label="Crossing time against speed" />
      </div>
      <p class="note">Power ∝ speed³, energy per distance ∝ speed². {lateText}.</p>
    </section>

    <section aria-labelledby="wi-battery">
      <h2 id="wi-battery" class="lbl">Battery size</h2>
      <p class="lead">More modules carry more of the day, until the charger or the time in berth is the limit.</p>
      <p class="now">
        <b>{num(b.batteryModules)} modules</b> · {pct(app.dayB.totals.electricShare)} on battery · {tripsNow} of {app.dayB.trips.length} round trips · +{num(app.weightB.added_t, 1)} t
      </p>

      <div class="cap lbl">
        <span>On battery, %</span>
        <span class="legend"><i class="solid"></i>energy <i class="dash"></i>round trips</span>
      </div>
      <div class="plot">
        <LineChart series={shareSeries} x={modulesX} y={shareY} bands={plateauBands} cursor={b.batteryModules} cursorLabel="{num(b.batteryModules)} modules" label="Share on battery against battery modules" />
      </div>
      <div class="cap lbl"><span>Added weight, t<sup class="ref">2</sup></span></div>
      <div class="plot">
        <LineChart series={weightSeries} x={modulesX} y={weightY} hlines={weightLines} cursor={b.batteryModules} cursorLabel="{num(app.weightB.added_t, 1)} t" label="Added weight against battery modules" />
      </div>
      <p class="note">
        Added weight is the new battery less today's, which comes out.
        {#if !overWeight}The {num(b.maxAddedWeight_t)} t limit is not reached in this range.{/if}
      </p>
    </section>

    <section aria-labelledby="wi-charger">
      <h2 id="wi-charger" class="lbl">Charger power</h2>
      <p class="lead">A bigger charger helps until the battery's own limit.</p>
      <p class="now">
        <b>{num(b.charger_kW)} kW</b> · {num(chargeNow.intoBattery_kW)} kW into the battery · limited by {chargeNow.cLimited ? 'the battery' : 'the charger'}
      </p>

      <div class="cap lbl"><span>On battery, %</span></div>
      <div class="plot">
        <LineChart series={chargerShare} x={chargerX} y={shareY} bands={limitBands} cursor={b.charger_kW} cursorLabel="{num(b.charger_kW)} kW" label="Share on battery against charger power" />
      </div>
      <div class="cap lbl"><span>Into the battery, kW<sup class="ref">3</sup></span></div>
      <div class="plot">
        <LineChart series={powerSeries} x={chargerX} y={powerY} hlines={capLines} cursor={b.charger_kW} label="Power into the battery against charger power" />
      </div>
      <p class="note">
        {#if limitFrom !== null}Above {num(cap_kW + b.quayPower_kW)} kW the battery, not the charger, sets the charging: {num(cap_kW)} kW into the battery, plus the {num(b.quayPower_kW)} kW the ship uses at the quay.{:else}With this battery the charger is never held back, up to {num(CHARGER_RANGE.max)} kW.{/if}
        {#if chargerPlateau && chargerPlateau.charger_kW > CHARGER_RANGE.min}The day is as good as it gets from {num(chargerPlateau.charger_kW)} kW.{/if}
      </p>
    </section>
  </div>

  {#snippet notes()}
    <Notes keys={noteKeys} />
  {/snippet}
</Sheet>

<style>
  .whatif {
    position: absolute;
    inset: 0;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    border-top: 1.5px solid var(--ink);
    margin-top: 0.5rem;
  }

  section {
    display: grid;
    grid-template-rows: auto auto auto auto minmax(0, 1fr) auto minmax(0, 1fr) auto;
    min-height: 0;
    min-width: 0;
    padding: 0.625rem 1.125rem 0.5rem;
    border-left: 1px solid var(--ink);
  }

  section:first-child {
    border-left: 0;
    padding-left: 1.625rem;
  }

  section:last-child {
    padding-right: 1.625rem;
  }

  h2 {
    margin: 0;
    font-size: 1rem;
    letter-spacing: 0.08em;
    color: var(--ink);
  }

  .lead {
    margin: 0.125rem 0 0;
    font-size: 0.8125rem;
    color: var(--ink-2);
  }

  .now {
    margin: 0.25rem 0 0.375rem;
    font-size: 0.875rem;
    color: var(--ink);
    font-variant-numeric: tabular-nums;
  }

  .cap {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 0.75rem;
    margin-top: 0.25rem;
    padding-top: 0.25rem;
    border-top: 1px solid var(--hair);
    font-size: 0.75rem;
    letter-spacing: 0.08em;
    color: var(--ink-2);
  }

  .cap .legend {
    letter-spacing: 0;
    text-transform: none;
    font-family: var(--text);
    font-size: 0.6875rem;
  }

  .legend i {
    display: inline-block;
    width: 1.125rem;
    margin: 0 0.25rem 0 0.5rem;
    vertical-align: 0.1875rem;
  }

  .legend .solid {
    border-top: 2px solid var(--charge);
  }

  .legend .dash {
    border-top: 2px dashed var(--ink-2);
  }

  .plot {
    position: relative;
    min-height: 0;
  }

  .note {
    margin: 0.25rem 0 0;
    font-size: 0.75rem;
    color: var(--ink-2);
    line-height: 1.3;
  }

  .ref {
    color: var(--sea);
    font-size: 0.625rem;
    margin-left: 0.125rem;
  }
</style>
