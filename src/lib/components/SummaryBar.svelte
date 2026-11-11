<!-- Sticky headline numbers: crossing time · kWh/crossing · electric share · diesel l/day · added draught · annual net cost. -->
<script lang="ts">
  import { sim } from '$lib/sim.svelte';
  import { TIMETABLE } from '$lib/defaults';
  import { kr, num, pct } from '$lib/format';

  const s = $derived(sim.sailing);
  const t = $derived(sim.day.totals);
  const dayLabel = $derived(sim.p.dayType === 'custom' ? 'custom day' : TIMETABLE[sim.p.dayType].label);
  const net = $derived(sim.economy.netAnnual_kr);

  const items = $derived([
    { label: 'Crossing', value: `${num(s.avgTime_min, 1)} min`, tab: 'sailing' as const },
    { label: 'Energy / crossing', value: `${num(s.avgEnergy_kWh, 0)} kWh`, tab: 'sailing' as const },
    { label: `Electric (${dayLabel})`, value: pct(t.electricShare, 0), tab: 'day' as const },
    { label: 'Diesel / day', value: `${num(t.dieselLitres, 0)} l`, tab: 'day' as const },
    { label: 'Added draught', value: `${num(sim.weight.draught_cm, 1)} cm`, tab: 'weight' as const },
    {
      label: net < -0.5 ? 'Annual net saving' : 'Annual net cost',
      value: kr(Math.abs(net)),
      tab: 'economy' as const
    }
  ]);
</script>

<div class="bar" role="region" aria-label="Summary">
  <div class="container items">
    {#each items as it (it.label)}
      <button type="button" class="item" class:active={sim.tab === it.tab} onclick={() => (sim.tab = it.tab)}>
        <span class="value">{it.value}</span>
        <span class="label">{it.label}</span>
      </button>
    {/each}
  </div>
</div>

<style>
  .bar {
    position: sticky;
    top: 0;
    z-index: 5;
    background: var(--surface);
    border-bottom: 1px solid var(--line);
    box-shadow: var(--shadow);
  }
  .items {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: 4px;
    padding-top: 6px;
    padding-bottom: 6px;
  }
  .item {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    min-width: 0;
    padding: 4px 8px;
    border: none;
    border-radius: 8px;
    background: transparent;
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
  }
  .item:hover,
  .item:focus-visible {
    background: var(--surface-2);
  }
  .value {
    font-size: 1.1rem;
    font-weight: 500;
    white-space: nowrap;
  }
  .label {
    font-size: 0.75rem;
    color: var(--ink-2);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 100%;
  }
  @media (max-width: 760px) {
    .items {
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 0 2px;
      padding-top: 2px;
      padding-bottom: 2px;
    }
    .item {
      padding: 3px 4px;
    }
    .value {
      font-size: 0.95rem;
    }
    .label {
      font-size: 0.68rem;
    }
  }
</style>
