<script lang="ts">
  import { app } from '$lib/app/state.svelte';
  import { num } from '$lib/app/format';
  import { NM_M, UI_DAY_TYPES, WEATHER, type WeatherId } from '$lib/model/defaults';
  import Sheet from '../Sheet.svelte';
  import Verdict from '../Verdict.svelte';
  import TitleBlock from '../TitleBlock.svelte';
  import Notes, { type Note } from '../Notes.svelte';
  import ShipProfile from '../ship/ShipProfile.svelte';
  import { stillScene, stopMinutes } from '../ship/scene';
  import { stateAt } from '$lib/model/day';
  import { charging } from '$lib/model/charging';

  /** The moment shown until the clock arrives (Task 10): 08:45, docked at Thyborøn and charging. */
  const T = 525;

  /** Short forms of the sources in `WEATHER`, to fit the notes strip. */
  const WEATHER_NOTE: Record<WeatherId, string> = {
    calm: "low end of the ferry manager's 40–60 kWh",
    normal: 'calibrated to the measured 168,000 l of diesel a year',
    windy: 'boat statistics, windy crossing'
  };

  const b = $derived(app.b);
  const dayLabel = $derived(UI_DAY_TYPES.find((d) => d.id === b.dayType)?.label.toLowerCase() ?? '');
  const subtitle = $derived(`Thyborøn – Agger · ${dayLabel}, ${WEATHER[b.weather].label.toLowerCase()} · your scenario`);

  const live = $derived(stateAt(app.dayB, T));
  const minutes = $derived(stopMinutes(app.rowsB, T));
  /** Timetable warnings sit under the verdict; the rest are drawn where they belong on the ship. */
  const verdictNotes = $derived(app.warningsB.filter((x) => x.id === 'late' || x.id === 'speed-cap'));

  const noteKeys: Note[] = $derived([
    { n: 1, text: `${num(WEATHER[b.weather].crossing_kWh, Number.isInteger(WEATHER[b.weather].crossing_kWh) ? 0 : 1)} kWh per crossing at 10.5 kn: ${WEATHER_NOTE[b.weather]}` },
    { n: 2, text: `${b.maxAddedWeight_t} t extra weight allowed: ferry manager, Lemvig Q&A 3 Nov 2026` },
    { n: 3, text: 'Hull after OSK-ShipTech GA rev F' }
  ]);
</script>

<Sheet title="A day on battery" {subtitle}>
  {#snippet aside()}
    <Verdict v={app.verdictB} todayShare={app.dayToday.totals.electricShare} dieselSavedPerYear_L={app.economyB.dieselAvoided_L} />
  {/snippet}

  <div class="day">
    <section class="drawing" aria-label="Side profile of Kanalen">
      <ShipProfile
        {live}
        p={b}
        w={app.weightB}
        scene={stillScene(live)}
        charge_kW={charging(b).power_kW}
        stopMinutes={minutes}
        warnings={app.warningsB}
      />
      {#if verdictNotes.length}
        <ul class="verdict-notes" aria-label="Warnings">
          {#each verdictNotes as n (n.id)}
            <li>
              <svg viewBox="0 0 12 11" aria-hidden="true"><path d="M6 0.5 11.5 10.5H0.5Z" /></svg>{n.text}
            </li>
          {/each}
        </ul>
      {/if}
    </section>

    <div class="band">
      <section aria-labelledby="keyplan-h">
        <div class="cap">
          <h2 id="keyplan-h" class="lbl">Key plan</h2>
          <span>Thyborøn Kanal · {num(b.routeDistance_m / NM_M, 1)} nm · {num(app.crossingB.time_min, 1)} min</span>
        </div>
        <!-- The key plan map goes here (Task 11). -->
        <div class="slot map"></div>
      </section>
      <section aria-labelledby="battery-h">
        <div class="cap">
          <h2 id="battery-h" class="lbl">Battery over the day</h2>
        </div>
        <!-- The battery chart and the departure schedule go here (Task 9). -->
        <div class="slot"></div>
      </section>
      <section aria-label="Your choices">
        <TitleBlock />
      </section>
    </div>
  </div>

  {#snippet notes()}
    <Notes keys={noteKeys} />
  {/snippet}
</Sheet>

<style>
  .day {
    position: absolute;
    inset: 0;
    display: grid;
    grid-template-rows: minmax(0, 1fr) 16.875rem;
    grid-template-columns: minmax(0, 1fr);
  }

  .drawing {
    position: relative;
    min-height: 0;
  }

  .verdict-notes {
    position: absolute;
    top: 0.25rem;
    right: 1.625rem;
    margin: 0;
    padding: 0;
    list-style: none;
    text-align: right;
    font-size: 0.8125rem;
    font-weight: 600;
    /* Amber, darkened for contrast on the paper. */
    color: #a9531b;
  }

  .verdict-notes li + li {
    margin-top: 0.125rem;
  }

  .verdict-notes svg {
    width: 0.75rem;
    height: 0.6875rem;
    margin-right: 0.375rem;
    vertical-align: -0.0625rem;
    fill: var(--amber);
  }

  .band {
    display: grid;
    grid-template-columns: 27% minmax(0, 1fr) 37%;
    border-top: 1.5px solid var(--ink);
    min-height: 0;
  }

  .band > section {
    position: relative;
    border-left: 1px solid var(--ink);
    min-height: 0;
    min-width: 0;
  }

  .band > section:first-child {
    border-left: 0;
  }

  .cap {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 0.75rem;
    padding: 0.5625rem 0.875rem 0;
  }

  .cap h2 {
    margin: 0;
    font-size: 0.875rem;
    letter-spacing: 0.08em;
    color: var(--ink);
  }

  .cap span {
    font-size: 0.8125rem;
    color: var(--ink-2);
    white-space: nowrap;
  }

  .slot {
    position: absolute;
    inset: 2.125rem 0.875rem 0.5rem;
  }

  .map {
    inset: 2.125rem 0.625rem 0.625rem;
    border: 1px solid var(--hair);
  }
</style>
