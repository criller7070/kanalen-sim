<!--
  The Emergency sheet (spec §10): what the rules require, the diesel-only endurance against the group's target,
  and the battery's reserve for an unscheduled crossing. It claims no compliance: anything without data reads
  "Not verified", and the sheet says it is not a regulatory assessment (CLAUDE.md rule 9).
-->
<script lang="ts">
  import { app } from '$lib/app/state.svelte';
  import { enduranceLine, legalBadge, num, reserveLine } from '$lib/app/format';
  import { UI_DAY_TYPES, WEATHER } from '$lib/model/defaults';
  import { emergency, LEGAL_CHECKS } from '$lib/model/emergency';
  import { NOT_REGULATORY } from '$lib/model/assumptions';
  import { formatClock } from '$lib/model/schedule';
  import Sheet from '../Sheet.svelte';
  import Verdict from '../Verdict.svelte';
  import Notes, { type Note } from '../Notes.svelte';

  const b = $derived(app.b);
  const day = $derived(app.dayB);
  const em = $derived(emergency(b, day));
  const dayLabel = $derived(UI_DAY_TYPES.find((d) => d.id === b.dayType)?.label.toLowerCase() ?? '');
  const subtitle = $derived(`Thyborøn – Agger · ${dayLabel}, ${WEATHER[b.weather].label.toLowerCase()} · your scenario`);
  const lowest = $derived(app.rowsB.find((r) => r.lowest));
  const targetLabel = $derived(em.notes[0]);
  const otherNotes = $derived(em.notes.slice(1));

  const noteKeys: Note[] = [
    { n: 1, text: 'Rules: DMA Notice D II-1 D (EU Directive 2009/45/EC)' },
    { n: 2, text: 'Diesel use: 0.257 l/kWh, onboard log' },
    { n: 3, text: 'Generator: Drive, Kanalan teknisk specifikation' }
  ];
</script>

<Sheet title="Emergency" {subtitle}>
  {#snippet aside()}
    <Verdict v={app.verdictB} todayShare={app.dayToday.totals.electricShare} dieselSavedPerYear_L={app.economyB.dieselAvoided_L} />
  {/snippet}

  <div class="emergency">
    <div class="cols">
      <section class="rules" aria-labelledby="em-rules">
        <h2 id="em-rules" class="lbl">What the rules require<sup class="ref">1</sup></h2>
        <p class="lead">
          Domestic passenger ships follow DMA Notice D II-1 D. SOLAS does not apply directly to domestic voyages. The route's sea-area class (C or D) is not verified.
        </p>
        <ul class="checks">
          {#each LEGAL_CHECKS as c (c.id)}
            <li>
              <div class="head">
                <h3>{c.rule}</h3>
                <span class="badge" class:unverified={c.status === 'not verified'}>{legalBadge(c.status)}</span>
              </div>
              <p>{c.requirement}</p>
              <p class="src">{c.source}</p>
            </li>
          {/each}
        </ul>
        <p class="lead">Keeping the diesel generators as backup leaves the propulsion restart and the generating sets as they are.</p>
      </section>

      <div class="right">
        <section aria-labelledby="em-endurance">
          <h2 id="em-endurance" class="lbl">Diesel-only endurance</h2>
          <p class="big" class:unverified={!em.verified}>{enduranceLine(em)}</p>
          <dl>
            <div>
              <dt>Target</dt>
              <dd>{num(em.target_h)} h</dd>
            </div>
            <div>
              <dt>Diesel use<sup class="ref">2</sup></dt>
              <dd>about {num(em.dieselPerHour_L)} l an hour at {num(b.cruiseSpeed_kn, 1)} kn, {WEATHER[b.weather].label.toLowerCase()}</dd>
            </div>
          </dl>
          <p class="small">{targetLabel}</p>
        </section>

        <section aria-labelledby="em-reserve">
          <h2 id="em-reserve" class="lbl">Battery reserve for an unscheduled crossing</h2>
          <p class="big">{reserveLine(em)}</p>
          <p class="small">
            For an ambulance or a fire engine outside the timetable. Counted above the {num(b.socMin_pct)} % floor at {num(day.crossing.energy_kWh)} kWh a crossing{#if lowest}; the lowest point is the return to Thyborøn at {formatClock(lowest.arriveThyboron)}{/if}.
          </p>
        </section>

        <section aria-labelledby="em-notes">
          <h2 id="em-notes" class="lbl">Notes<sup class="ref">3</sup></h2>
          <ul class="notes-list">
            {#each otherNotes as n (n)}<li>{n}</li>{/each}
          </ul>
        </section>
      </div>
    </div>

    <p class="statement"><b>{NOT_REGULATORY}</b> Nothing on this sheet says the ferry meets a rule. Where we have no data it reads "Not verified".</p>
  </div>

  {#snippet notes()}
    <Notes keys={noteKeys} />
  {/snippet}
</Sheet>

<style>
  .emergency {
    position: absolute;
    inset: 0;
    display: grid;
    grid-template-rows: minmax(0, 1fr) auto;
    border-top: 1.5px solid var(--ink);
    margin-top: 0.5rem;
  }

  .cols {
    display: grid;
    grid-template-columns: 52% minmax(0, 1fr);
    min-height: 0;
  }

  .cols > section,
  .right {
    min-width: 0;
    min-height: 0;
    padding: 1rem 1.375rem 1rem;
  }

  /* Both columns fill the sheet: the rules share the left column's height, the right column's three blocks share the right's. */
  .rules {
    display: flex;
    flex-direction: column;
    padding-left: 1.625rem;
  }

  .right {
    border-left: 1px solid var(--ink);
    padding-right: 1.625rem;
    display: grid;
    grid-template-rows: repeat(3, minmax(0, 1fr));
    gap: 1.25rem;
  }

  .right > section {
    padding-bottom: 1.25rem;
    border-bottom: 1px solid var(--hair);
  }

  .right > section:last-child {
    border-bottom: 0;
  }

  h2 {
    margin: 0;
    font-size: 1.125rem;
    letter-spacing: 0.08em;
    color: var(--ink);
  }

  h3 {
    margin: 0;
    font-size: 1.1875rem;
    font-weight: 600;
    color: var(--ink);
  }

  .lead {
    margin: 0.375rem 0 0.75rem;
    font-size: 0.9375rem;
    line-height: 1.4;
    color: var(--ink-2);
  }

  .checks {
    flex: 1;
    display: flex;
    flex-direction: column;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .checks li {
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: center;
    padding: 0.75rem 0;
    border-top: 1px solid var(--hair);
  }

  .checks li:first-child {
    border-top: 1.5px solid var(--ink);
  }

  .head {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 1rem;
  }

  .checks p {
    margin: 0.375rem 0 0;
    font-size: 1rem;
    line-height: 1.4;
    color: var(--ink);
  }

  .checks .src {
    font-size: 0.8125rem;
    color: var(--ink-2);
  }

  .badge {
    flex: none;
    padding: 0.0625rem 0.5rem;
    border: 1px solid var(--ink);
    font: 600 0.75rem/1.5 var(--label);
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--ink);
  }

  .badge.unverified {
    border-color: var(--amber);
    border-style: dashed;
    color: #a9531b;
  }

  .big {
    margin: 0.5rem 0 0.625rem;
    font-size: 1.75rem;
    font-weight: 600;
    line-height: 1.2;
    color: var(--ink);
    font-variant-numeric: tabular-nums;
  }

  .big.unverified {
    color: #a9531b;
  }

  dl {
    margin: 0;
  }

  dl > div {
    display: flex;
    justify-content: space-between;
    gap: 1rem;
    padding: 0.3125rem 0;
    border-bottom: 1px solid var(--hair-2);
    font-size: 1rem;
  }

  dt {
    color: var(--ink-2);
  }

  dd {
    margin: 0;
    text-align: right;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }

  .small {
    margin: 0.5rem 0 0;
    font-size: 0.9375rem;
    line-height: 1.4;
    color: var(--ink-2);
  }

  .notes-list {
    margin: 0.5rem 0 0;
    padding: 0 0 0 1rem;
    font-size: 0.9375rem;
    line-height: 1.45;
    color: var(--ink-2);
  }

  .statement {
    margin: 0 1.625rem 0.75rem;
    padding: 0.5rem 0.875rem;
    border: 1.5px solid var(--ink);
    font-size: 0.9375rem;
    color: var(--ink);
  }

  .ref {
    color: var(--sea);
    font-size: 0.625rem;
    margin-left: 0.125rem;
  }
</style>
