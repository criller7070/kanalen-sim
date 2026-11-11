<script lang="ts">
  import Knob from '$lib/components/Knob.svelte';
  import Stat from '$lib/components/Stat.svelte';
  import { sim } from '$lib/sim.svelte';
  import { BUDGET_CONTEXT } from '$lib/defaults';
  import { QUAY_NAME } from '$lib/model';
  import { kr, num, pct } from '$lib/format';

  const p = $derived(sim.p);
  const e = $derived(sim.economy);
  const cx = $derived(e.capex);
  const sc = $derived(e.scenario);
  const td = $derived(e.today);
  const saving = $derived(e.netAnnual_kr < -0.5);
  const notes = $derived(sim.warnings.filter((w) => w.level === 'info' && w.topic === 'economy'));

  const context = $derived([
    { label: saving ? 'Net saving of this scenario' : 'Net cost of this scenario', value: Math.abs(e.netAnnual_kr), main: true },
    { label: 'Ferry maintenance today', value: BUDGET_CONTEXT.maintenance_kr, main: false },
    { label: 'Dredging', value: BUDGET_CONTEXT.dredging_kr, main: false }
  ]);
  const contextMax = $derived(Math.max(...context.map((c) => c.value), 1));

  const compare = $derived([
    { label: 'Energy demand', today: `${num(td.demand_kWh / 1000)} MWh`, scen: `${num(sc.demand_kWh / 1000)} MWh` },
    { label: 'Electric share', today: pct(td.electricShare, 1), scen: pct(sc.electricShare, 1) },
    { label: 'Diesel', today: `${num(td.dieselLitres)} l`, scen: `${num(sc.dieselLitres)} l` },
    { label: 'Grid electricity', today: `${num(td.grid_kWh / 1000)} MWh`, scen: `${num(sc.grid_kWh / 1000)} MWh` },
    { label: 'Diesel cost', today: kr(td.dieselCost_kr), scen: kr(sc.dieselCost_kr) },
    { label: 'Generator maintenance', today: kr(td.dieselMaint_kr), scen: kr(sc.dieselMaint_kr) },
    { label: 'Electricity cost', today: kr(td.elCost_kr), scen: kr(sc.elCost_kr) },
    { label: 'Energy cost total', today: kr(td.opCost_kr), scen: kr(sc.opCost_kr), total: true },
    { label: 'CO₂', today: `${num(td.co2_t)} t`, scen: `${num(sc.co2_t)} t` }
  ]);
</script>

<div class="tab-body">
  <section class="card">
    <h2><span class="material-icons" aria-hidden="true">account_balance</span>Per year, compared with today</h2>
    <p class="card-sub">
      Today = 156 kWh 2017 battery and 45 kVA at Thyborøn, on the same timetable, always at the scenario's cruise speed
      (so "slow when slack" counts as a saving). All 365 days of 2026 by day type. Lemvig looks at the annual cost, not
      the upfront cost.
    </p>
    <div class="hero" class:saving>
      <div class="hero-label">{saving ? 'Annual net saving' : 'Annual net cost'} incl. financing</div>
      <div class="hero-value">{kr(Math.abs(e.netAnnual_kr))}</div>
      <div class="hero-sub">
        {kr(e.annuity_kr)} loan payment + {kr(e.batteryReserve_kr)} battery reserve − {kr(e.opSaving_kr)} energy saving
      </div>
    </div>
    <div class="stats" style="margin-top: 12px">
      <Stat label="Simple payback" value={Number.isFinite(e.payback_years) ? `${num(e.payback_years, 1)} years` : 'never'} sub={`net CAPEX ÷ energy saving`} />
      <Stat label="Diesel saved" value={`${num(e.dieselSaved_L)} l`} sub={`${num(td.dieselLitres)} → ${num(sc.dieselLitres)} l per year`} />
      <Stat label="Fuel saving" value={kr(e.fuelSaving_kr)} sub="diesel + generator maintenance" />
      <Stat label="Electricity cost" value={kr(sc.elCost_kr)} sub={`${kr(e.extraElectricity_kr)} more than today`} />
      <Stat label="CO₂ saved" value={`${num(e.co2Saved_t)} t`} sub={`${num(td.co2_t)} → ${num(sc.co2_t)} t per year`} />
      <Stat label="Annual energy" value={`${num(sc.demand_kWh / 1000)} MWh`} sub={`${pct(sc.electricShare, 1)} electric`} />
    </div>
    {#each notes as n (n.id)}
      <p class="note info"><span class="material-icons" aria-hidden="true">info</span>{n.text}</p>
    {/each}
  </section>

  <div class="cols-2">
    <section class="card">
      <h2><span class="material-icons" aria-hidden="true">compare_arrows</span>Energy per year</h2>
      <div class="table-wrap">
        <table class="simple">
          <thead><tr><th></th><th class="r">Today</th><th class="r">Scenario</th></tr></thead>
          <tbody>
            {#each compare as r (r.label)}
              <tr class:total={r.total}><td>{r.label}</td><td class="r">{r.today}</td><td class="r">{r.scen}</td></tr>
            {/each}
          </tbody>
        </table>
      </div>
      <details class="table-toggle">
        <summary>By day type</summary>
        <div class="table-wrap">
          <table class="simple">
            <thead><tr><th>Day type</th><th class="r">Days</th><th class="r">Electric</th><th class="r">Diesel / day</th></tr></thead>
            <tbody>
              {#each sc.byDayType as dt (dt.id)}
                <tr><td>{dt.label}</td><td class="r">{dt.days}</td><td class="r">{pct(dt.totals.electricShare, 1)}</td><td class="r">{num(dt.totals.dieselLitres)} l</td></tr>
              {/each}
            </tbody>
          </table>
        </div>
      </details>
    </section>

    <section class="card">
      <h2><span class="material-icons" aria-hidden="true">construction</span>Investment (CAPEX)</h2>
      <div class="table-wrap">
        <table class="simple">
          <tbody>
            <tr><td>Battery {cx.shipUpgraded ? `(${num(p.batteryCapacity_kWh)} kWh × €${num(p.eurPerKWh)})` : '(today’s, already paid)'}</td><td class="r">{kr(cx.battery_kr)}</td></tr>
            <tr><td>Inverter / converter ({num(cx.inverter_kW)} kW × €{num(p.inverter_eurPerKW)})</td><td class="r">{kr(cx.inverter_kr)}</td></tr>
            <tr><td>Ship integration</td><td class="r">{kr(cx.integration_kr)}</td></tr>
            {#each Object.values(cx.quays) as q (q.quay)}
              <tr>
                <td>
                  {QUAY_NAME[q.quay]} quay
                  {#if q.upgraded}<span class="muted">(charger + grid fee {kr(q.gridFee_kr)} + cable {kr(q.cable_kr)})</span>{:else}<span class="muted">(no new charger)</span>{/if}
                </td>
                <td class="r">{kr(q.total_kr)}</td>
              </tr>
            {/each}
            <tr class="total"><td>Total</td><td class="r">{kr(cx.total_kr)}</td></tr>
            <tr><td>State grant ({p.grant_pct} %)</td><td class="r">−{kr(cx.grant_kr)}</td></tr>
            <tr class="total"><td>Financed</td><td class="r">{kr(cx.net_kr)}</td></tr>
            <tr><td>Annual payment ({p.interest_pct} %, {p.loanYears} years)</td><td class="r">{kr(e.annuity_kr)}</td></tr>
            <tr><td>Battery reserve (÷ {p.batteryLifetime_years} years)</td><td class="r">{kr(e.batteryReserve_kr)}</td></tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>

  <section class="card">
    <h2><span class="material-icons" aria-hidden="true">pie_chart</span>In context</h2>
    <p class="card-sub">
      Kanalen's yearly budget is ≈ {kr(BUDGET_CONTEXT.budget_kr)} (50 % tickets, 50 % the municipalities). This scenario's
      net {saving ? 'saving' : 'cost'} is {pct(Math.abs(e.netAnnual_kr) / BUDGET_CONTEXT.budget_kr, 1)} of it.
    </p>
    <div class="bars">
      {#each context as c (c.label)}
        <div class="bar-row">
          <span class="bar-label">{c.label}</span>
          <span class="bar-track"><span class="bar" class:main={c.main} class:good={c.main && saving} style:width="{(c.value / contextMax) * 100}%"></span></span>
          <span class="bar-value num">{kr(c.value)}</span>
        </div>
      {/each}
    </div>
  </section>

  <div class="cols-2">
    <section class="card">
      <h2><span class="material-icons" aria-hidden="true">local_gas_station</span>Energy prices &amp; CO₂</h2>
      <div class="knobs">
        <Knob k="dieselPrice_krPerL" />
        <Knob k="elPrice_krPerKWh" />
        <Knob k="sfc_gPerKWh" />
        <Knob k="dieselDensity" />
        <Knob k="dieselMaint_krPerKWh" />
        <Knob k="co2Diesel_kgPerL" />
        <Knob k="co2Grid_kgPerKWh" />
      </div>
    </section>
    <section class="card">
      <h2><span class="material-icons" aria-hidden="true">request_quote</span>Investment &amp; financing</h2>
      <div class="knobs">
        <Knob k="shipIntegration_mkr" />
        <Knob k="charger_mkr" />
        <Knob k="inverter_eurPerKW" />
        <Knob k="gridFee_krPerKW" />
        <Knob k="cableLength_m" />
        <Knob k="cable_krPerM" />
        <Knob k="grant_pct" />
        <Knob k="interest_pct" />
        <Knob k="loanYears" />
        <Knob k="batteryLifetime_years" />
        <Knob k="eurToDkk" />
      </div>
    </section>
  </div>
</div>

<style>
  .hero {
    background: var(--err-bg);
    border-radius: 12px;
    padding: 14px 16px;
  }
  .hero.saving {
    background: var(--ok-bg);
  }
  .hero-label {
    font-size: 0.85rem;
    color: var(--ink-2);
  }
  .hero-value {
    font-size: 2.6rem;
    font-weight: 500;
    line-height: 1.15;
  }
  .hero-sub {
    font-size: 0.85rem;
    color: var(--ink-2);
  }
  .info {
    display: flex;
    gap: 6px;
    align-items: flex-start;
    margin-top: 12px;
  }
  .info .material-icons {
    font-size: 18px;
    color: var(--info);
  }
  .bars {
    display: grid;
    gap: 10px;
  }
  .bar-row {
    display: grid;
    grid-template-columns: minmax(0, 220px) minmax(0, 1fr) 96px;
    align-items: center;
    gap: 12px;
    font-size: 0.88rem;
  }
  .bar-track {
    display: block;
    height: 16px;
  }
  .bar {
    display: block;
    height: 100%;
    min-width: 2px;
    border-radius: 0 4px 4px 0;
    background: var(--muted);
    opacity: 0.55;
  }
  .bar.main {
    background: var(--err);
    opacity: 1;
  }
  .bar.main.good {
    background: var(--ok);
  }
  .bar-value {
    text-align: right;
  }
  @media (max-width: 600px) {
    .bar-row {
      grid-template-columns: minmax(0, 1fr) 84px;
    }
    .bar-label {
      grid-column: 1 / -1;
    }
  }
</style>
