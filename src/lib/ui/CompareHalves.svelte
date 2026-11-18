<!--
  Compare (spec §6.5): two hard halves, A above B, each with its own small verdict, key numbers and the ship
  at that minute; the difference line between them. Both sail B's day and weather and share the one clock.
  Only B's verdict is the navy plate; A's is outlined, so the sheet keeps one reversed plate (CLAUDE.md rule 7).
-->
<script lang="ts">
  import { app } from '$lib/app/state.svelte';
  import { clock } from '$lib/app/clock.svelte';
  import { scenarioLine } from '$lib/app/compare';
  import { num, verdictLines } from '$lib/app/format';
  import { stateAt, type DayResult } from '$lib/model/day';
  import { charging } from '$lib/model/charging';
  import type { Params } from '$lib/model/defaults';
  import type { Verdict } from '$lib/model/verdict';
  import type { Weight } from '$lib/model/weight';
  import type { ScheduleRow } from '$lib/model/schedule';
  import ShipProfile from './ship/ShipProfile.svelte';
  import { sceneAt, stopMinutes, stopSpan } from './ship/scene';

  const aIsToday = $derived(!app.url.a);

  type Half = { key: 'a' | 'b'; tag: string; p: Params; day: DayResult; w: Weight; v: Verdict; rows: ScheduleRow[] };
  const halves: Half[] = $derived([
    { key: 'a', tag: aIsToday ? "A · Today's ferry" : 'A · copy of your scenario', p: app.a, day: app.dayA, w: app.weightA, v: app.verdictA, rows: app.rowsA },
    { key: 'b', tag: 'B · Your scenario', p: app.b, day: app.dayB, w: app.weightB, v: app.verdictB, rows: app.rowsB }
  ]);
</script>

{#snippet verdict(v: Verdict, reversed: boolean)}
  {@const lines = verdictLines(v.headline)}
  <div class="verdict" class:reversed data-state={v.state}>
    <p class="big">
      <svg width="20" height="20" viewBox="0 0 30 30" aria-hidden="true">
        {#if v.state === 'battery'}
          <circle cx="15" cy="15" r="13.5" fill="none" class="ok" stroke-width="2.5" />
          <path d="M8.5 15.5l4.2 4.2L21.8 10" fill="none" class="ok" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" />
        {:else if v.state === 'diesel'}
          <path d="M15 2.8 28 26.2H2Z" fill="none" stroke="var(--amber)" stroke-width="2.5" stroke-linejoin="round" />
          <path d="M15 11v7.2" stroke="var(--amber)" stroke-width="2.8" stroke-linecap="round" />
          <circle cx="15" cy="22" r="1.7" fill="var(--amber)" />
        {:else}
          <circle cx="15" cy="15" r="13.5" fill="none" class="bad" stroke-width="2.5" />
          <path d="M10 10l10 10M20 10 10 20" class="bad" stroke-width="2.8" stroke-linecap="round" />
        {/if}
      </svg>
      <span>{lines.headline}</span>
    </p>
    <p class="sub">
      {#if v.state === 'battery'}
        All {v.crossings} crossings · 0 litres of diesel today
      {:else if v.state === 'infeasible'}
        <b>{lines.limit}.</b> {v.detail}
      {:else}
        {v.detail}
      {/if}
    </p>
  </div>
{/snippet}

<div class="compare">
  {#each halves as h, i (h.key)}
    {@const live = stateAt(h.day, clock.t)}
    {#if i === 1}
      <div class="diff" role="table" aria-label="What changes from A to B">
        <div class="diff-head lbl" role="rowheader">B against A</div>
        {#each app.diff as d (d.label)}
          <div class="cell" role="row">
            <span class="name" role="cell">{d.label}</span>
            <span class="ab" role="cell">{d.a} → {d.b}</span>
            <b role="cell">{d.delta}</b>
            {#if d.note}<span class="note">{d.note}</span>{/if}
          </div>
        {/each}
      </div>
    {/if}
    <section class="half" aria-label={h.tag}>
      <div class="info">
        <div class="tag-row">
          <h2 class="lbl">{h.tag}</h2>
          {#if h.key === 'a'}
            <span class="actions">
              <button type="button" class="lbl" onclick={() => app.copyBToA()} title="Make A a copy of your scenario, to compare two of your own">Copy B to A</button>
              {#if !aIsToday}
                <button type="button" class="lbl" onclick={() => app.todayAsA()}>Today as A</button>
              {/if}
            </span>
          {/if}
        </div>
        {@render verdict(h.v, h.key === 'b')}
        <p class="facts">{scenarioLine(h.p)}</p>
        <p class="facts">Battery now <b>{num(live.soc_pct)} %</b> · {num(live.soc_kWh)} kWh · added weight {num(h.w.added_t, 1)} t · draught {num(h.w.newDraught_m, 3)} m</p>
      </div>
      <div class="ship">
        <ShipProfile
          compact
          {live}
          p={h.p}
          w={h.w}
          hasTower={h.p.daytimeCharging}
          scene={sceneAt(live, stopSpan(h.day, clock.t), h.p.daytimeCharging)}
          charge_kW={charging(h.p).power_kW}
          stopMinutes={stopMinutes(h.rows, clock.t)}
        />
      </div>
    </section>
  {/each}
</div>

<style>
  .compare {
    position: absolute;
    inset: 0;
    display: grid;
    grid-template-rows: minmax(0, 1fr) auto minmax(0, 1fr);
  }

  .half {
    display: grid;
    grid-template-columns: 24rem minmax(0, 1fr);
    min-height: 0;
  }

  .info {
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 0.375rem;
    padding: 0.375rem 0 0.375rem 1.625rem;
    min-width: 0;
  }

  .tag-row {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.5rem;
  }

  .tag-row h2 {
    margin: 0;
    font-size: 0.875rem;
    letter-spacing: 0.08em;
    color: var(--ink);
  }

  .actions {
    display: flex;
    gap: 0.375rem;
  }

  .actions button {
    margin: 0;
    padding: 0.125rem 0.5rem;
    border: 1px solid var(--ink);
    background: var(--paper);
    color: var(--ink);
    font-size: 0.6875rem;
    letter-spacing: 0.07em;
    cursor: pointer;
    transition: background var(--motion), color var(--motion);
  }

  .actions button:hover {
    background: var(--ink);
    color: var(--paper);
  }

  .verdict {
    padding: 0.4375rem 0.75rem 0.5rem;
    border: 1.5px solid var(--ink);
    color: var(--ink);
  }

  .verdict.reversed {
    background: var(--ink);
    color: var(--on-ink);
  }

  .big {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    margin: 0;
    font-size: 1.25rem;
    font-weight: 700;
    line-height: 1.15;
  }

  .big svg {
    flex: none;
    width: 1.25rem;
    height: 1.25rem;
  }

  .ok {
    stroke: var(--charge);
  }

  .reversed .ok {
    stroke: var(--tick-ok);
  }

  .bad {
    stroke: var(--red);
  }

  .reversed .bad {
    stroke: var(--red-on-ink);
  }

  .sub {
    margin: 0.1875rem 0 0;
    font-size: 0.75rem;
    line-height: 1.3;
    color: var(--ink-2);
  }

  .reversed .sub {
    color: var(--on-ink-2);
  }

  .facts {
    margin: 0;
    font-size: 0.75rem;
    line-height: 1.3;
    color: var(--ink-2);
  }

  .facts b {
    color: var(--ink);
  }

  .ship {
    position: relative;
    min-height: 0;
  }

  .diff {
    display: grid;
    /* The third cell, "Diesel per year (from the estimated 168,000 l)", is the one long label: wide enough for one line, so the figures line up. */
    grid-template-columns: 6.5rem repeat(2, minmax(0, 1fr)) minmax(0, 1.8fr) repeat(5, minmax(0, 1fr));
    align-items: start;
    gap: 0 0.75rem;
    margin: 0 1.625rem;
    padding: 0.375rem 0 0.4375rem;
    border-top: 1px solid var(--ink);
    border-bottom: 1px solid var(--ink);
  }

  .diff-head {
    font-size: 0.75rem;
    letter-spacing: 0.08em;
    color: var(--ink);
    padding-top: 0.0625rem;
  }

  .cell {
    display: flex;
    flex-direction: column;
    min-width: 0;
    font-variant-numeric: tabular-nums;
  }

  .name {
    font-size: 0.75rem;
    font-weight: 600;
    line-height: 1.2;
    color: var(--ink);
  }

  .ab {
    font-size: 0.75rem;
    color: var(--ink-2);
    white-space: nowrap;
  }

  .note {
    margin-top: 0.125rem;
    font-size: 0.625rem;
    line-height: 1.2;
    color: var(--ink-2);
    white-space: nowrap;
  }

  .cell b {
    font-size: 1rem;
    color: var(--ink);
    white-space: nowrap;
  }
</style>
