<script lang="ts">
  import Knob from '$lib/components/Knob.svelte';
  import Stat from '$lib/components/Stat.svelte';
  import { sim } from '$lib/sim.svelte';
  import { CHEMISTRIES, TODAY } from '$lib/defaults';
  import { num, signed } from '$lib/format';

  const p = $derived(sim.p);
  const w = $derived(sim.weight);
  const t = (x: number) => `${signed(Number(x.toFixed(1)), (v) => num(v, 1))} t`;
</script>

<div class="tab-body">
  <section class="card">
    <h2><span class="material-icons" aria-hidden="true">scale</span>Is the ferry heavier?</h2>
    <div class="verdict" class:ok={w.notHeavier}>
      <span class="material-icons" aria-hidden="true">{w.notHeavier ? 'check_circle' : 'warning'}</span>
      <div>
        <div class="v-title">{w.notHeavier ? 'Not heavier than today' : `${num(w.net_t, 1)} t heavier than today`}</div>
        <div class="v-sub">
          {w.notHeavier
            ? `${num(-w.net_t, 1)} t lighter once the offsets are taken into account.`
            : `Sits ${num(w.draught_cm, 1)} cm deeper – design draught ${num(p.designDraught_m, 2)} m → ${num(w.newDraught_m, 3)} m.`}
        </div>
      </div>
    </div>
    <div class="stats" style="margin-top: 12px">
      <Stat label="Net added weight" value={t(w.net_t)} tone={w.notHeavier ? 'ok' : 'warn'} />
      <Stat label="Extra draught" value={`${num(w.draught_cm, 1)} cm`} sub={`at ${num(p.tpc_tPerCm, 1)} t/cm`} />
      <Stat label="Share of deadweight" value={`${num(w.pctDwt, 1)} %`} sub={`of ${num(p.dwt_t)} t DWT`} />
      <Stat label="Car equivalents lost" value={num(w.carsLost, 1)} sub={`at ${num(p.carWeight_t, 2)} t per car`} />
    </div>
  </section>

  <div class="cols-2">
    <section class="card">
      <h2><span class="material-icons" aria-hidden="true">calculate</span>Weight breakdown</h2>
      <div class="table-wrap">
        <table class="simple">
          <tbody>
            <tr>
              <td>New battery <span class="muted">({num(p.batteryCapacity_kWh)} kWh × {num(p.kgPerKWh, 1)} kg/kWh × {num(p.installFactor, 2)})</span></td>
              <td class="r">{num(w.newBattery_t, 2)} t</td>
            </tr>
            <tr>
              <td>Today's battery removed <span class="muted">({TODAY.batteryCapacity_kWh} kWh × {CHEMISTRIES.today.kgPerKWh} kg/kWh × {num(p.installFactor, 2)})</span></td>
              <td class="r">−{num(w.todayBattery_t, 2)} t</td>
            </tr>
            <tr class="total"><td>Battery change</td><td class="r">{t(w.batteryDelta_t)}</td></tr>
            <tr><td>Diesel no longer carried <span class="muted">({num(p.dieselRemoved_m3, 1)} m³ × {num(p.dieselDensity, 2)})</span></td><td class="r">−{num(w.dieselRemoved_t, 2)} t</td></tr>
            <tr><td>Ballast / trim water removed</td><td class="r">−{num(p.ballastRemoved_t, 2)} t</td></tr>
            <tr><td>Generator removed</td><td class="r">−{num(p.generatorRemoved_t, 2)} t</td></tr>
            <tr class="total"><td>Net added weight</td><td class="r">{t(w.net_t)}</td></tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="card">
      <h2><span class="material-icons" aria-hidden="true">remove_circle_outline</span>Weight you can take off</h2>
      <div class="knobs">
        <Knob k="dieselRemoved_m3" />
        <Knob k="ballastRemoved_t" />
        <Knob k="generatorRemoved_t" />
        <Knob k="installFactor" />
      </div>
    </section>
  </div>

  <section class="card">
    <h2><span class="material-icons" aria-hidden="true">sailing</span>Hull (2016 design)</h2>
    <div class="knobs">
      <Knob k="tpc_tPerCm" />
      <Knob k="dwt_t" />
      <Knob k="designDraught_m" />
      <Knob k="carWeight_t" />
    </div>
  </section>
</div>

<style>
  .verdict {
    display: flex;
    gap: 12px;
    align-items: center;
    padding: 14px 16px;
    border-radius: 12px;
    background: var(--warn-bg);
  }
  .verdict.ok {
    background: var(--ok-bg);
  }
  .verdict .material-icons {
    font-size: 32px;
    color: var(--warn);
  }
  .verdict.ok .material-icons {
    color: var(--ok);
  }
  .v-title {
    font-size: 1.3rem;
    font-weight: 500;
  }
  .v-sub {
    color: var(--ink-2);
    font-size: 0.9rem;
  }
</style>
