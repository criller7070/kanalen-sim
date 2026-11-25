<script lang="ts">
  import { onMount } from 'svelte';
  import { app } from '$lib/app/state.svelte';
  import { clock, dayWindow } from '$lib/app/clock.svelte';
  import { choicesFromSearch, panelFromSearch } from '$lib/app/url';
  import { lowestLine, momentParts, num } from '$lib/app/format';
  import { NM_M, UI_DAY_TYPES, WEATHER, type WeatherId } from '$lib/model/defaults';
  import Sheet from '../Sheet.svelte';
  import Verdict from '../Verdict.svelte';
  import TitleBlock from '../TitleBlock.svelte';
  import ChoicesPanel from '../ChoicesPanel.svelte';
  import Notes, { type Note } from '../Notes.svelte';
  import ShipProfile from '../ship/ShipProfile.svelte';
  import PlayBar from '../PlayBar.svelte';
  import { sceneAt, stopMinutes, stopSpan } from '../ship/scene';
  import { stateAt } from '$lib/model/day';
  import { charging } from '$lib/model/charging';
  import DayChart from '../DayChart.svelte';
  import DepartureSchedule from '../DepartureSchedule.svelte';
  import KeyPlan from '../KeyPlan.svelte';
  import CompareHalves from '../CompareHalves.svelte';

  /** The bottom band's middle panel; `?panel=schedule` opens the schedule (for screenshots), read once. */
  let panel = $state<'chart' | 'schedule'>('chart');
  /** The "Your choices" side bar floats over the sheet; closed to start with, `?choices=open` opens it (for screenshots). */
  let choicesOpen = $state(false);
  let choicesButton = $state<HTMLButtonElement>();
  onMount(() => {
    panel = panelFromSearch(location.search);
    choicesOpen = choicesFromSearch(location.search);
  });

  function setChoices(open: boolean) {
    choicesOpen = open;
    // Closing hands the focus back to the button that opened it.
    if (!open) choicesButton?.focus({ preventScroll: true });
  }

  function onkey(e: KeyboardEvent) {
    if (e.key === 'Escape' && choicesOpen) setChoices(false);
  }

  /** Short forms of the sources in `WEATHER`, to fit the notes strip. */
  const WEATHER_NOTE: Record<WeatherId, string> = {
    calm: "low end of the ferry manager's 40–60 kWh",
    normal: 'calibrated to the estimated 168,000 l of diesel a year',
    windy: 'boat statistics, windy crossing'
  };

  const b = $derived(app.b);
  const dayLabel = $derived(UI_DAY_TYPES.find((d) => d.id === b.dayType)?.label.toLowerCase() ?? '');
  const subtitle = $derived(
    `Thyborøn – Agger · ${dayLabel}, ${WEATHER[b.weather].label.toLowerCase()} · ${app.compare ? (app.url.a ? 'A against B' : 'Today against your scenario') : 'your scenario'}`
  );

  // Everything that moves reads the model's timeline at the clock's minute, so the picture never lies (rule 4).
  const win = $derived(dayWindow(app.dayB));
  const live = $derived(stateAt(app.dayB, clock.t));
  const scene = $derived(sceneAt(live, stopSpan(app.dayB, clock.t), b.daytimeCharging));
  const minutes = $derived(stopMinutes(app.rowsB, clock.t));
  const moment = $derived(momentParts(live, b.plugTime_min));

  /** Timetable warnings sit under the verdict; the rest are drawn where they belong on the ship. */
  const verdictNotes = $derived(app.warningsB.filter((x) => x.id === 'late' || x.id === 'speed-cap'));

  const noteKeys: Note[] = $derived([
    { n: 1, text: `${num(WEATHER[b.weather].crossing_kWh, Number.isInteger(WEATHER[b.weather].crossing_kWh) ? 0 : 1)} kWh per crossing at 10.5 kn: ${WEATHER_NOTE[b.weather]}` },
    { n: 2, text: `${b.maxAddedWeight_t} t extra weight allowed: ferry manager, Lemvig Q&A 3 Nov 2026` },
    { n: 3, text: 'Hull after OSK-ShipTech GA rev F' }
  ]);
</script>

<svelte:window onkeydown={onkey} />

<Sheet title="A day on battery" {subtitle}>
  {#snippet tools()}
    <button
      type="button"
      class="open"
      bind:this={choicesButton}
      aria-expanded={choicesOpen}
      aria-label="Open your choices"
      onclick={() => setChoices(true)}
    >
      <svg viewBox="0 0 16 14" aria-hidden="true"><path d="M0 1.5h16M0 7h16M0 12.5h16" /></svg>Your choices
    </button>
  {/snippet}
  {#snippet aside()}
    {#if app.compare}
      <!-- In Compare the verdicts sit in the halves, so the clock takes the verdict's place. -->
      <div class="playbar-aside">
        <PlayBar {clock} window={win} caption="{moment.place} · {moment.activity}" />
      </div>
    {:else}
      <Verdict v={app.verdictB} todayShare={app.dayToday.totals.electricShare} dieselSavedPerYear_L={app.economyB.dieselAvoided_L} />
    {/if}
  {/snippet}

  <div class="day">
    {#if app.compare}
    <section class="drawing" aria-label="Compare: A and B">
      <CompareHalves />
    </section>
    {:else}
    <section class="drawing" aria-label="Side profile of Kanalen">
      <ShipProfile
        {live}
        p={b}
        w={app.weightB}
        {scene}
        hasTower={b.daytimeCharging}
        charge_kW={charging(b).power_kW}
        stopMinutes={minutes}
        warnings={app.warningsB}
      />
      <div class="playbar">
        <PlayBar {clock} window={win} caption="{moment.place} · {moment.activity}" />
      </div>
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
    {/if}

    <div class="band">
      <section aria-labelledby="keyplan-h">
        <div class="cap">
          <h2 id="keyplan-h" class="lbl">Key plan</h2>
          <span>Thyborøn Kanal · {num(b.routeDistance_m / NM_M, 1)} nm · {num(app.crossingB.time_min, 1)} min</span>
        </div>
        <div class="slot map">
          <KeyPlan position={live.position} charging={live.shore_kW > 0} onopen={() => app.go('route')} />
        </div>
      </section>
      <section aria-label="Battery over the day and departure schedule">
        <div class="cap">
          <div class="switch" role="group" aria-label="Show">
            <button type="button" class="lbl" aria-pressed={panel === 'chart'} onclick={() => (panel = 'chart')}>Battery over the day</button>
            <button type="button" class="lbl" aria-pressed={panel === 'schedule'} onclick={() => (panel = 'schedule')}>Departure schedule</button>
          </div>
          <span>{lowestLine(app.rowsB)}</span>
        </div>
        <div class="slot">
          {#if panel === 'chart'}
            <DayChart day={app.dayB} rows={app.rowsB} p={b} now={clock.t} onpick={(t) => clock.seek(t)} />
          {:else}
            <DepartureSchedule rows={app.rowsB} floor_pct={b.socMin_pct} now={clock.t} onpick={(t) => clock.seek(t)} />
          {/if}
        </div>
      </section>
    </div>
  </div>

  {#snippet overlay()}
    <ChoicesPanel open={choicesOpen} onclose={() => setChoices(false)}>
      <TitleBlock />
    </ChoicesPanel>
  {/snippet}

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

  .open {
    display: inline-flex;
    align-items: center;
    gap: 0.5625rem;
    font: 600 0.875rem/1 var(--label);
    letter-spacing: 0.07em;
    text-transform: uppercase;
    padding: 0.5rem 0.875rem;
    color: var(--ink);
    background: var(--paper);
    border: 1px solid var(--ink);
    cursor: pointer;
    white-space: nowrap;
    transition: background-color var(--motion);
  }

  .open:hover {
    background: var(--paper-2);
  }

  .open svg {
    width: 1rem;
    height: 0.875rem;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
  }

  .playbar {
    position: absolute;
    top: 0.5rem;
    left: 1.625rem;
    z-index: 1;
  }

  .playbar-aside {
    width: 18rem;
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
    grid-template-columns: 36% minmax(0, 1fr);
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

  .switch {
    display: flex;
    gap: 0.875rem;
  }

  .switch button {
    margin: 0;
    padding: 0 0 0.125rem;
    border: 0;
    border-bottom: 2px solid transparent;
    background: none;
    font-size: 0.875rem;
    letter-spacing: 0.08em;
    color: var(--ink-2);
    cursor: pointer;
    transition: color var(--motion), border-color var(--motion);
  }

  .switch button[aria-pressed='true'] {
    color: var(--ink);
    border-bottom-color: var(--ink);
  }

  .switch button:hover:not([aria-pressed='true']) {
    color: var(--ink);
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
