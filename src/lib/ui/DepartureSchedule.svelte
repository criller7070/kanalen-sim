<!--
  The departure schedule (spec §6.3), redrawn in the drawing's language: one row per round trip, rush rows
  tinted, the current row reversed, the lowest return tagged, the battery on return as a bar with a tick at the window's floor,
  and what the charger puts back. Clicking a row jumps the day to that round trip's return to Thyborøn.
-->
<script lang="ts">
  import { formatClock, type ScheduleRow } from '$lib/model/schedule';
  import { chargeCell, dayStarts, num, scheduleTimes } from '$lib/app/format';
  import { currentRow } from './ship/scene';

  interface Props {
    rows: ScheduleRow[];
    /** The battery window's floor, where the bar's red tick goes. */
    floor_pct: number;
    now: number;
    onpick: (t: number) => void;
  }

  let { rows, floor_pct, now, onpick }: Props = $props();

  const cur = $derived(currentRow(rows, now));
  const starts = $derived(dayStarts(rows));
  const late = (r: ScheduleRow) => r.late_min >= 0.5;
  /** The rest of spec §6.3's charging figures, on hover: effective power, minutes and % added. */
  const detail = (r: ScheduleRow) =>
    r.overnight
      ? r.fullAfter_min === null
        ? `${num(r.chargePower_kW)} kW for the night, not enough to refill`
        : `Full after ${num(r.fullAfter_min)} min at ${num(r.chargePower_kW)} kW`
      : r.chargePower_kW <= 0
        ? undefined
        : `${num(r.chargePower_kW)} kW into the battery for ${num(r.available_min)} min · +${num(r.added_pct)} % of the battery`;

  let box = $state<HTMLDivElement>();

  // Keep the current row in view while the day plays (the table scrolls on long days).
  $effect(() => {
    const row = box?.querySelector<HTMLElement>('tr.now');
    if (row && box) {
      const top = row.offsetTop - (box.querySelector('thead')?.clientHeight ?? 0);
      if (top < box.scrollTop || row.offsetTop + row.clientHeight > box.scrollTop + box.clientHeight) box.scrollTop = Math.max(0, top);
    }
    void cur;
  });
</script>

<div class="sched" bind:this={box}>
  <table>
    <colgroup>
      <col class="c-t1" /><col class="c-t" /><col class="c-t" /><col class="c-t" /><col class="c-tag" /><col class="c-bar" /><col class="c-pct" /><col />
    </colgroup>
    <thead>
      <tr class="lbl">
        <th scope="col">Thyborøn</th>
        <th scope="col">Agger</th>
        <th scope="col"><abbr title="Departs from Agger">Dep.</abbr></th>
        <th scope="col">Back</th>
        <th scope="col"><span class="visually-hidden">Rush or now</span></th>
        <th scope="col" colspan="2">Battery on return</th>
        <th scope="col">Charging at Thyborøn</th>
      </tr>
    </thead>
    <tbody>
      {#each rows as r, i (r.n)}
        {@const times = scheduleTimes(r)}
        {#if starts[i] !== null}
          <tr class="day lbl"><td colspan="8">{starts[i] === 1 ? 'Next day' : `Day +${starts[i]}`}</td></tr>
        {/if}
        <tr class:rush={r.rush} class:now={i === cur} class:late={late(r)}>
          <td class="t strong">
            <button type="button" class="jump" onclick={() => onpick(r.arriveThyboron)} aria-label="Show round trip {r.n}, back at Thyborøn {formatClock(r.arriveThyboron)}"
            ></button>{times[0].text}{#if times[0].plus}<sup>+{times[0].plus}</sup>{/if}
          </td>
          {#each times.slice(1) as c, k (k)}
            <td class="t">{c.text}{#if c.plus}<sup>+{c.plus}</sup>{/if}</td>
          {/each}
          <td class="tag lbl">{i === cur ? 'Now' : r.rush ? 'Rush' : ''}</td>
          <td class="bar-c">
            <span class="bar" class:diesel={!r.onBattery}><i style:width="{Math.max(0, Math.min(100, r.socReturn_pct))}%"></i><b style:left="{floor_pct}%"></b></span>
          </td>
          <td class="pct">
            {num(r.socReturn_pct)} %{#if r.lowest}<span class="low lbl">Lowest</span>{/if}
          </td>
          <td class="ch" title={detail(r)}>{chargeCell(r)}</td>
        </tr>
      {/each}
    </tbody>
  </table>
</div>

<style>
  .sched {
    position: absolute;
    inset: 0;
    overflow-y: auto;
  }

  table {
    width: 100%;
    table-layout: fixed;
    border-collapse: collapse;
    font-size: 0.75rem;
    line-height: 1;
    white-space: nowrap;
  }

  thead th {
    position: sticky;
    top: 0;
    z-index: 1;
    background: var(--paper);
    padding: 0 0.375rem 0.25rem 0;
    text-align: left;
    font-size: 0.625rem;
    font-weight: 600;
    letter-spacing: 0.04em;
    color: var(--ink-2);
    overflow: hidden;
    border-bottom: 1.5px solid var(--ink);
  }

  abbr {
    text-decoration: none;
  }

  td {
    padding: 0 0.375rem 0 0;
    height: 0.85rem;
    border-bottom: 1px solid var(--hair-2);
    color: var(--ink);
  }

  tr {
    position: relative;
  }

  tr.rush td {
    background: rgba(232, 131, 58, 0.11);
  }

  .c-t1 {
    width: 3.875rem;
  }

  .c-t {
    width: 3.25rem;
  }

  .c-tag {
    width: 2.25rem;
  }

  .c-bar {
    width: 3.5rem;
  }

  .c-pct {
    width: 4.75rem;
  }

  th:first-child,
  .t:first-child {
    padding-left: 0.25rem;
  }

  .strong {
    font-weight: 600;
  }

  /* A day change is marked once as a row, and per cell only where a round trip itself crosses midnight. */
  sup {
    margin-left: 0.0625rem;
    font-size: 0.5rem;
    font-weight: 600;
    vertical-align: 0.25rem;
    line-height: 0;
  }

  tr.day td {
    height: 0.75rem;
    padding-left: 0.25rem;
    font-size: 0.625rem;
    letter-spacing: 0.06em;
    color: var(--ink-2);
    background: var(--paper-2);
    border-bottom: 1.5px solid var(--ink);
    border-top: 1.5px solid var(--ink);
  }

  tr.late .t {
    color: #a9531b;
  }

  .tag {
    font-size: 0.625rem;
    color: #a9531b;
  }

  .bar {
    position: relative;
    display: block;
    height: 0.375rem;
    background: var(--hair-2);
  }

  .bar i {
    position: absolute;
    inset: 0 auto 0 0;
    background: var(--charge);
  }

  .bar.diesel i {
    background: var(--amber);
  }

  /* The window's floor (its left is set from the window in use). */
  .bar b {
    position: absolute;
    top: -0.125rem;
    bottom: -0.125rem;
    width: 1.5px;
    background: var(--red);
  }

  .pct {
    font-weight: 600;
  }

  .low {
    margin-left: 0.3125rem;
    padding: 0.0625rem 0.1875rem;
    border: 1px solid currentColor;
    font-size: 0.625rem;
    vertical-align: 0.0625rem;
  }

  .ch {
    font-size: 0.6875rem;
    color: #237a55;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  /* The current round trip, reversed like the active segment of a control. */
  tr.now td {
    background: var(--ink);
    color: var(--on-ink);
    border-bottom-color: var(--ink);
  }

  tr.now .tag,
  tr.now.late .t {
    color: var(--on-ink);
  }

  tr.now .ch {
    color: var(--tick-ok);
  }

  tr.now .bar {
    background: rgba(255, 255, 255, 0.25);
  }

  tr.now .bar b {
    background: var(--red-on-ink);
  }

  /* The row is one big button: the jump button's hit area covers the row. */
  .jump {
    position: absolute;
    inset: 0;
    width: 100%;
    padding: 0;
    border: 0;
    background: transparent;
    cursor: pointer;
  }

  .jump:focus-visible {
    outline-offset: -2px;
  }

  tbody tr:hover:not(.now) td {
    background: var(--sea-tint);
  }
</style>
