<script lang="ts">
  import AssumptionChip from '$lib/components/AssumptionChip.svelte';
  import { sim } from '$lib/sim.svelte';
  import { DEFAULTS } from '$lib/defaults';
  import { KNOBS, type NumericKey } from '$lib/knobs';

  const sources = [
    { name: 'thyboronagger.dk', what: 'Timetable (read 7 Oct 2026), ferry facts.' },
    { name: 'Danfoss case study (2019)', what: 'Kanalen hybrid system: 2 × 78 kWh battery, 45 kVA shore connection, 2 × 374 kW propulsion.' },
    { name: 'VVM-redegørelse Agger (2016)', what: 'Hull (LBP 42.3 m × 11.5 m, Cwp 0.85), DWT 150 t, design draught 2.20 m, diesel tank 30 m³, trim tanks 2 × 18.1 m³.' },
    { name: 'Corvus Energy datasheets', what: 'Dolphin NxtGen Energy / Power (NCA) and Blue Whale (LFP): kg/kWh and C-rates.' },
    { name: 'Echandia datasheet', what: 'LTO Energy: 12.9 kg/kWh, 50 000 cycles @ 50 % DoD.' },
    { name: 'Zinus ZPP800 product sheet (Oct 2026)', what: 'Automatic plug-in: 20–45 s connection, DC 5520 A / 8000 A peak ≤ 1500 V, AC 3 × 2760 A ≤ 1000 V, 4 or 8 cables.' },
    { name: 'N1 tariffs 2026', what: 'Grid connection fee 2144 kr/kW ex VAT.' },
    { name: 'Ea Energianalyse (2025)', what: 'Electricity prices and taxes (elafgift almost zero 2026–27).' },
    { name: 'ABB / Øresundslinjen', what: 'Operating practice for battery ferries: charge to ≈ 83 %, diesel below 30 %.' },
    { name: 'AIS data', what: 'Observed service speed ≈ 7.9 kn.' }
  ];

  const assumptions = (Object.keys(KNOBS) as NumericKey[]).filter((k) => KNOBS[k].assumption);

  const simplifications = [
    'Propulsion follows the propeller law P ∝ vⁿ calibrated at one point; real power also depends on loading, wind, waves and water depth.',
    'Manoeuvring time and energy are fixed per crossing; the current only changes speed over ground, not the power needed.',
    'The battery starts every day at max SOC (overnight charge at Thyborøn). The Day tab checks whether the night is long enough.',
    'Whenever the battery would go below min SOC the diesel generators cover the shortfall; they never charge the battery.',
    'While docked, shore power first covers the dock load and the rest charges the battery. The first connection time of every stop runs on the battery.',
    'A late arrival delays the next departure; the timetable is not changed.',
    'Battery losses on discharge, ageing and temperature are not modelled. Discharge C-rate limits are only reported, not enforced.',
    'Annual figures weight each day type by its number of days in 2026. Holidays are counted as Sun/holiday days.',
    'CAPEX for a quay is only counted when its charger is bigger than today’s. Today’s battery counts as already paid for.'
  ];

  const fmt = (k: NumericKey, v: number) => `${String(Number(v.toPrecision(6)))} ${KNOBS[k].unit}`.trim();
</script>

<div class="tab-body">
  <section class="card">
    <h2><span class="material-icons" aria-hidden="true">help_outline</span>Assumptions to check with Lemvig</h2>
    <p class="card-sub">These values are estimates. They are marked <AssumptionChip /> next to their knob.</p>
    <div class="table-wrap">
      <table class="simple">
        <thead><tr><th>Knob</th><th class="r">Now</th><th class="r">Default</th><th>Why this value</th></tr></thead>
        <tbody>
          {#each assumptions as k (k)}
            <tr>
              <td>{KNOBS[k].label}</td>
              <td class="r" class:changed={sim.p[k] !== DEFAULTS[k]}>{fmt(k, sim.p[k])}</td>
              <td class="r">{fmt(k, DEFAULTS[k])}</td>
              <td class="why">{KNOBS[k].info}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </section>

  <div class="cols-2">
    <section class="card">
      <h2><span class="material-icons" aria-hidden="true">menu_book</span>Sources</h2>
      <ul class="list">
        {#each sources as s (s.name)}
          <li><strong>{s.name}</strong> – {s.what}</li>
        {/each}
      </ul>
    </section>
    <section class="card">
      <h2><span class="material-icons" aria-hidden="true">rule</span>How the model simplifies</h2>
      <ul class="list">
        {#each simplifications as s (s)}
          <li>{s}</li>
        {/each}
      </ul>
    </section>
  </div>
</div>

<style>
  .list {
    margin: 0;
    padding-left: 18px;
    display: grid;
    gap: 8px;
    font-size: 0.9rem;
  }
  .why {
    white-space: normal !important;
    min-width: 260px;
    color: var(--ink-2);
  }
  .changed {
    font-weight: 500;
    color: var(--primary);
  }
</style>
