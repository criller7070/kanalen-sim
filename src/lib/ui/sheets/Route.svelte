<!--
  The Route sheet (spec §8): the sea chart with the ferry moving with the clock, and the depth along the route
  against the draught. Everything that moves reads stateAt(app.dayB, clock.t), as on "The day".
-->
<script lang="ts">
  import { app } from '$lib/app/state.svelte';
  import { clock, dayWindow } from '$lib/app/clock.svelte';
  import { momentParts } from '$lib/app/format';
  import { UI_DAY_TYPES, WEATHER } from '$lib/model/defaults';
  import { stateAt } from '$lib/model/day';
  import { crossingSoFar_kWh, ferryLabel } from '$lib/map/marker';
  import { routeLength_m } from '$lib/map/route';
  import type { DepthSample } from '$lib/map/depth';
  import Sheet from '../Sheet.svelte';
  import Verdict from '../Verdict.svelte';
  import Notes, { type Note } from '../Notes.svelte';
  import PlayBar from '../PlayBar.svelte';
  import RouteMap from '../RouteMap.svelte';
  import DepthProfile from '../DepthProfile.svelte';

  const b = $derived(app.b);
  const dayLabel = $derived(UI_DAY_TYPES.find((d) => d.id === b.dayType)?.label.toLowerCase() ?? '');
  const subtitle = $derived(`Thyborøn – Agger · ${dayLabel}, ${WEATHER[b.weather].label.toLowerCase()} · your scenario`);

  const win = $derived(dayWindow(app.dayB));
  const live = $derived(stateAt(app.dayB, clock.t));
  const moment = $derived(momentParts(live, b.plugTime_min));
  const label = $derived(ferryLabel(live, app.crossingB, crossingSoFar_kWh(app.dayB, clock.t), b.plugTime_min));

  /** The seabed along the route, read from the chart by RouteMap; undefined until then. */
  let depths = $state<DepthSample[] | null | undefined>(undefined);

  // Short enough to sit on one line beside the footer at every window size (the sheet scales as one drawing).
  const noteKeys: Note[] = [
    { n: 1, text: 'Chart: Open Waters Seamap (fallback: OpenFreeMap + OpenSeaMap)' },
    { n: 2, text: 'Route: OpenStreetMap way 27832399' },
    { n: 3, text: 'Depth: chart seabed elevation, not corrected for water level' }
  ];
</script>

<Sheet title="Route" {subtitle}>
  {#snippet aside()}
    <Verdict v={app.verdictB} todayShare={app.dayToday.totals.electricShare} dieselSavedPerYear_L={app.economyB.dieselAvoided_L} />
  {/snippet}

  <div class="route">
    <section class="chart" aria-label="Sea chart of the crossing">
      <RouteMap position={live.position} charging={live.shore_kW > 0} {label} ondepths={(s) => (depths = s)} />
      <div class="playbar">
        <PlayBar {clock} window={win} caption="{moment.place} · {moment.activity}" />
      </div>
    </section>
    <section class="profile" aria-label="Depth along the route">
      <DepthProfile samples={depths} draught_m={app.weightB.newDraught_m} maxDraught_m={b.maxDraught_m} position={live.position} length_m={routeLength_m()} />
    </section>
  </div>

  {#snippet notes()}
    <Notes keys={noteKeys} />
  {/snippet}
</Sheet>

<style>
  .route {
    position: absolute;
    inset: 0;
    display: grid;
    grid-template-rows: minmax(0, 1fr) 13.5rem;
  }

  .chart {
    position: relative;
    margin: 0.5rem 1.625rem 0.75rem;
    border: 1px solid var(--hair);
    min-height: 0;
  }

  .playbar {
    position: absolute;
    top: 0.625rem;
    left: 0.625rem;
    z-index: 2;
    /* The play bar inside is 18rem wide, so the card is that plus its padding. */
    width: 19.5rem;
    box-sizing: border-box;
    padding: 0.5rem 0.75rem 0.375rem;
    background: rgb(248 249 247 / 0.94);
    border: 1px solid var(--hair);
  }

  .profile {
    position: relative;
    border-top: 1.5px solid var(--ink);
    min-height: 0;
  }
</style>
