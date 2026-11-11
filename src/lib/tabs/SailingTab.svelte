<script lang="ts">
  import Knob from '$lib/components/Knob.svelte';
  import Stat from '$lib/components/Stat.svelte';
  import LineChart from '$lib/components/LineChart.svelte';
  import { sim } from '$lib/sim.svelte';
  import { speedChange, speedSweep, type Crossing } from '$lib/model';
  import { num, signed } from '$lib/format';

  const s = $derived(sim.sailing);
  const p = $derived(sim.p);
  const sweep = $derived(speedSweep(p));
  const tooFast = (v: number) => v >= s.maxSpeed_kn - 1e-9;
  const ex = $derived(speedChange(p.speedExponent, 10, 8));
  const mine = $derived(speedChange(p.speedExponent, 10, p.cruiseSpeed_kn));
  const pc = (x: number) => `${signed(Math.round(x * 100), (v) => num(v))} %`;
  const dirs = $derived<{ name: string; c: Crossing }[]>([
    { name: 'Thyborøn → Agger', c: s.ta },
    { name: 'Agger → Thyborøn', c: s.at }
  ]);
</script>

<div class="tab-body">
  <div class="cols-2">
    <section class="card">
      <h2><span class="material-icons" aria-hidden="true">speed</span>Speed &amp; route</h2>
      <div class="knobs">
        <Knob k="cruiseSpeed_kn" />
        <Knob k="current_kn" />
        <Knob k="routeDistance_m" />
        <Knob k="hotelLoad_kW" />
        <Knob k="manoeuvreTime_min" />
        <Knob k="manoeuvreEnergy_kWh" />
      </div>
    </section>

    <section class="card">
      <h2><span class="material-icons" aria-hidden="true">settings</span>Propeller law</h2>
      <p class="card-sub">P(v) = P<sub>ref</sub> · (v / v<sub>ref</sub>)<sup>n</sup></p>
      <div class="knobs">
        <Knob k="refPower_kW" />
        <Knob k="refSpeed_kn" />
        <Knob k="speedExponent" />
        <Knob k="maxPropulsion_kW" />
      </div>
    </section>
  </div>

  <section class="card">
    <h2><span class="material-icons" aria-hidden="true">insights</span>Per crossing at {num(p.cruiseSpeed_kn, 1)} kn</h2>
    <div class="stats">
      <Stat
        label="Propulsion power"
        value={`${num(s.ta.power_kW)} kW`}
        sub={`${num((s.ta.power_kW / p.maxPropulsion_kW) * 100)} % of ${num(p.maxPropulsion_kW)} kW installed`}
        tone={s.ta.overPower ? 'err' : undefined}
      />
      <Stat label="Max achievable speed" value={`${num(s.maxSpeed_kn, 1)} kn`} sub="at installed power" />
      {#each dirs as d (d.name)}
        <Stat
          label={d.name}
          value={`${num(d.c.crossingTime_min, 1)} min`}
          sub={`${num(d.c.energy_kWh)} kWh · ${num(d.c.sog_kn, 1)} kn over ground`}
          tone={d.c.sogTooLow ? 'err' : undefined}
        />
      {/each}
    </div>
    <div class="table-wrap" style="margin-top: 12px">
      <table class="simple">
        <thead>
          <tr><th>Energy per crossing</th><th class="r">Thyborøn → Agger</th><th class="r">Agger → Thyborøn</th></tr>
        </thead>
        <tbody>
          <tr><td>Cruise ({num(s.ta.cruiseTime_min, 1)} / {num(s.at.cruiseTime_min, 1)} min)</td><td class="r">{num(s.ta.cruiseEnergy_kWh, 1)} kWh</td><td class="r">{num(s.at.cruiseEnergy_kWh, 1)} kWh</td></tr>
          <tr><td>Manoeuvring</td><td class="r">{num(s.ta.manoeuvreEnergy_kWh, 1)} kWh</td><td class="r">{num(s.at.manoeuvreEnergy_kWh, 1)} kWh</td></tr>
          <tr><td>Hotel load</td><td class="r">{num(s.ta.hotelEnergy_kWh, 1)} kWh</td><td class="r">{num(s.at.hotelEnergy_kWh, 1)} kWh</td></tr>
          <tr class="total"><td>Total</td><td class="r">{num(s.ta.energy_kWh, 1)} kWh</td><td class="r">{num(s.at.energy_kWh, 1)} kWh</td></tr>
        </tbody>
      </table>
    </div>
  </section>

  <section class="card">
    <h2><span class="material-icons" aria-hidden="true">show_chart</span>Energy and time vs speed</h2>
    <p class="card-sub">
      Mean of both directions. The line turns grey above {num(s.maxSpeed_kn, 1)} kn, where the {num(p.maxPropulsion_kW)} kW installed is not enough.
    </p>
    <div class="cols-2">
      <div>
        <h3>Energy per crossing</h3>
        <LineChart
          ariaLabel="Energy per crossing against speed"
          series={[{ label: 'Energy per crossing', data: sweep.map((d) => ({ x: d.speed_kn, y: d.energy_kWh })), dim: tooFast }]}
          xTitle="Speed (kn)"
          yTitle="kWh per crossing"
          xMin={4}
          xMax={11}
          xStep={1}
          yMin={0}
          marker={{ x: p.cruiseSpeed_kn, y: s.avgEnergy_kWh, label: `${num(p.cruiseSpeed_kn, 1)} kn · ${num(s.avgEnergy_kWh)} kWh`, side: 'left' }}
          tooltipTitle={(x) => `${num(x, 2)} kn`}
          tooltipValue={(y) => `${num(y, 1)} kWh`}
        />
      </div>
      <div>
        <h3>Crossing time</h3>
        <LineChart
          ariaLabel="Crossing time against speed"
          series={[{ label: 'Crossing time', data: sweep.map((d) => ({ x: d.speed_kn, y: d.time_min })), dim: tooFast }]}
          xTitle="Speed (kn)"
          yTitle="Minutes per crossing"
          xMin={4}
          xMax={11}
          xStep={1}
          yMin={0}
          marker={{ x: p.cruiseSpeed_kn, y: s.avgTime_min, label: `${num(p.cruiseSpeed_kn, 1)} kn · ${num(s.avgTime_min, 1)} min`, side: 'right' }}
          refLines={[{ y: p.aggerOffset_min, label: `${p.aggerOffset_min} min slot to Agger departure` }]}
          tooltipTitle={(x) => `${num(x, 2)} kn`}
          tooltipValue={(y) => `${num(y, 1)} min`}
        />
      </div>
    </div>
    <details class="table-toggle">
      <summary>Show as table</summary>
      <div class="table-wrap">
        <table class="simple">
          <thead><tr><th class="r">Speed (kn)</th><th class="r">Energy (kWh)</th><th class="r">Crossing (min)</th><th>Within installed power</th></tr></thead>
          <tbody>
            {#each sweep.filter((d) => Number.isInteger(d.speed_kn * 2)) as d (d.speed_kn)}
              <tr>
                <td class="r">{num(d.speed_kn, 1)}</td>
                <td class="r">{d.energy_kWh === null ? '–' : num(d.energy_kWh, 1)}</td>
                <td class="r">{d.time_min === null ? '–' : num(d.time_min, 1)}</td>
                <td>{d.overPower ? 'No' : 'Yes'}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </details>
  </section>

  <section class="card">
    <h2><span class="material-icons" aria-hidden="true">lightbulb</span>Why slowing down pays</h2>
    <p class="note">
      Power grows with v<sup>{num(p.speedExponent, 2)}</sup>, but a slower ferry is at sea for longer, so the energy per
      distance only grows with v<sup>{num(p.speedExponent - 1, 2)}</sup>. Going from 10 to 8 kn:
    </p>
    <div class="stats" style="margin-top: 12px">
      <Stat label="Propulsion power" value={pc(ex.power)} />
      <Stat label="Cruise time" value={pc(ex.time)} />
      <Stat label="Cruise energy" value={pc(ex.energy)} />
    </div>
    {#if Math.abs(p.cruiseSpeed_kn - 10) > 0.05 && Math.abs(p.cruiseSpeed_kn - 8) > 0.05}
      <p class="note" style="margin-top: 12px">
        Your {num(p.cruiseSpeed_kn, 1)} kn compared with 10 kn: power {pc(mine.power)}, cruise time {pc(mine.time)}, cruise
        energy {pc(mine.energy)}.
      </p>
    {/if}
  </section>
</div>
