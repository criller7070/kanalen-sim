<script lang="ts">
  import Select, { Option } from '@smui/select';
  import SegmentedButton, { Segment, Label } from '@smui/segmented-button';
  import Knob from '$lib/components/Knob.svelte';
  import Toggle from '$lib/components/Toggle.svelte';
  import Stat from '$lib/components/Stat.svelte';
  import InfoTip from '$lib/components/InfoTip.svelte';
  import { sim } from '$lib/sim.svelte';
  import { CHEMISTRIES, CONNECTOR, VOLTAGE_RANGE, type ChemistryId, type CurrentType, type QuayId } from '$lib/defaults';
  import { maxChargePower_kW, QUAY_NAME, socLimits_kWh } from '$lib/model';
  import { num } from '$lib/format';

  const p = $derived(sim.p);
  const chem = $derived(CHEMISTRIES[p.chemistry]);
  const lim = $derived(socLimits_kWh(p));
  const s = $derived(sim.sailing);
  const year = $derived(sim.economy.scenario);
  const efcPerYear = $derived(p.batteryCapacity_kWh > 0 ? year.discharged_kWh / p.batteryCapacity_kWh : 0);
  const usedC = $derived(Math.max(sim.chargers.thyboron.cRate, sim.chargers.agger.cRate));
  const crossingsOnBattery = $derived(s.avgEnergy_kWh > 0 ? lim.usable / s.avgEnergy_kWh : 0);
  const lifeYears = $derived(
    chem.cycleLife && efcPerYear > 0 ? (chem.cycleLife.cycles * chem.cycleLife.dod_pct) / 100 / efcPerYear : null
  );
  const vr = $derived(VOLTAGE_RANGE[p.currentType]);
  const notes = $derived(sim.warnings.filter((w) => w.level === 'info' && w.topic === 'battery'));
  const quays: { id: QuayId; on: 'thyboronOn' | 'aggerOn'; kVA: 'thyboron_kVA' | 'agger_kVA' }[] = [
    { id: 'thyboron', on: 'thyboronOn', kVA: 'thyboron_kVA' },
    { id: 'agger', on: 'aggerOn', kVA: 'agger_kVA' }
  ];
</script>

<div class="tab-body">
  <div class="cols-2">
    <section class="card">
      <h2><span class="material-icons" aria-hidden="true">battery_full</span>Battery</h2>
      <div class="chem">
        <Select
          variant="outlined"
          label="Chemistry preset"
          bind:value={() => p.chemistry, (v: ChemistryId) => sim.setChemistry(v)}
        >
          {#each Object.values(CHEMISTRIES) as c (c.id)}
            <Option value={c.id}>{c.label}</Option>
          {/each}
        </Select>
        <p class="note">{chem.note} Picking a preset fills in the four values below; you can still edit them.</p>
      </div>
      <div class="knobs">
        <Knob k="batteryCapacity_kWh" />
        <Knob k="maxC" />
        <Knob k="kgPerKWh" />
        <Knob k="eurPerKWh" />
        <Knob k="socMin_pct" />
        <Knob k="socMax_pct" />
      </div>
    </section>

    <section class="card">
      <h2><span class="material-icons" aria-hidden="true">insights</span>What the battery can do</h2>
      <div class="stats">
        <Stat label="Usable energy" value={`${num(lim.usable)} kWh`} sub={`${p.socMin_pct}–${p.socMax_pct} % of ${num(p.batteryCapacity_kWh)} kWh`} />
        <Stat label="Crossings on a full battery" value={num(crossingsOnBattery, 1)} sub={`at ${num(s.avgEnergy_kWh)} kWh each, no charging`} />
        <Stat label="Max charge power" value={`${num(maxChargePower_kW(p))} kW`} sub={`${p.maxC} C × ${num(p.batteryCapacity_kWh)} kWh`} />
        <Stat
          label="C-rate used while docked"
          value={`${num(usedC, 2)} C`}
          sub={usedC >= p.maxC - 1e-9 && usedC > 0 ? 'limited by the battery' : `of ${p.maxC} C allowed`}
          tone={usedC >= p.maxC - 1e-9 && usedC > 0 ? 'warn' : undefined}
        />
        <Stat label="Discharge while sailing" value={`${num(s.dischargeC, 2)} C`} sub={`${num(s.ta.power_kW + p.hotelLoad_kW)} kW propulsion + hotel`} />
        <Stat label="Full cycles per year" value={num(efcPerYear)} sub={`${num(efcPerYear / 365, 1)} per day (equivalent full cycles)`} />
        <Stat
          label="Cycle life"
          value={lifeYears === null ? 'n/a' : `≈ ${num(lifeYears, 0)} years`}
          sub={chem.cycleLife ? `${num(chem.cycleLife.cycles)} cycles @ ${chem.cycleLife.dod_pct} % DoD` : 'not in the datasheet – ask the supplier'}
        />
      </div>
      {#each notes as n (n.id)}
        <p class="note info"><span class="material-icons" aria-hidden="true">info</span>{n.text}</p>
      {/each}
    </section>
  </div>

  <section class="card">
    <h2><span class="material-icons" aria-hidden="true">ev_station</span>Chargers</h2>
    <p class="card-sub">
      Power into battery = min(kVA × pf × efficiency, C-rate × capacity). While docked the shore power first covers the
      {num(p.dockPower_kW)} kW dock load.
    </p>
    <div class="cols-2">
      {#each quays as q (q.id)}
        {@const c = sim.chargers[q.id]}
        <div class="quay" class:off={!p[q.on]}>
          <div class="quay-head">
            <h3>{QUAY_NAME[q.id]}</h3>
            <Toggle k={q.on} text={p[q.on] ? 'On' : 'Off'} />
          </div>
          <Knob k={q.kVA} disabled={!p[q.on]} />
          {#if c.active}
            <div class="stats">
              <Stat label="Into battery while docked" value={`${num(c.dockedIntoBattery_kW)} kW`} sub={`${num(c.intoBattery_kW)} kW with no load (overnight)`} tone={c.cLimited ? 'warn' : undefined} />
              <Stat label="C-rate" value={`${num(c.cRate, 2)} C`} sub={c.cLimited ? 'battery is the limit' : 'charger is the limit'} />
              <Stat
                label={`Current${p.currentType === 'AC' ? ' per phase' : ''}`}
                value={`${num(c.current_A)} A`}
                sub={`at ${num(p.voltage_V)} V ${p.currentType} · rating ${num(c.ratingContinuous_A)} A`}
                tone={c.overContinuous || c.overVoltage ? 'err' : 'ok'}
              />
              <Stat label="Cables needed" value={String(c.cables)} sub={`${p.ampsPerCable} A each · ${CONNECTOR.name} has 4 or 8`} tone={c.tooManyCables ? 'err' : undefined} />
            </div>
          {:else}
            <p class="note muted">No charging at {QUAY_NAME[q.id]} – the ferry runs on its battery (or diesel) while docked here.</p>
          {/if}
        </div>
      {/each}
    </div>
  </section>

  <section class="card">
    <h2><span class="material-icons" aria-hidden="true">electrical_services</span>Connection</h2>
    <div class="current-type">
      <span class="lbl">Charging current</span>
      <SegmentedButton
        segments={['DC', 'AC'] as CurrentType[]}
        singleSelect
        bind:selected={() => p.currentType, (v: CurrentType) => sim.setCurrentType(v)}
      >
        {#snippet segment(seg: CurrentType)}
          <Segment segment={seg}><Label>{seg}</Label></Segment>
        {/snippet}
      </SegmentedButton>
      <InfoTip
        text={`${CONNECTOR.name}: DC ${num(CONNECTOR.dcContinuous_A)} A continuous / ${num(CONNECTOR.dcPeak_A)} A peak at ≤ ${CONNECTOR.dcMax_V} V; AC 3 × ${num(CONNECTOR.acContinuousPerPhase_A)} A continuous at ≤ ${CONNECTOR.acMax_V} V. DC: I = P / V. AC: I = P / (√3 · V · pf).`}
      />
    </div>
    <div class="knobs">
      {#key p.currentType}
        <Knob k="voltage_V" min={vr.min} max={vr.max} />
      {/key}
      <Knob k="connectionTime_s" />
      <Knob k="dockPower_kW" />
      <Knob k="powerFactor" />
      <Knob k="chargeEfficiency" />
      <Knob k="ampsPerCable" />
    </div>
  </section>
</div>

<style>
  .chem {
    display: grid;
    gap: 8px;
    margin-bottom: 8px;
  }
  .quay {
    border: 1px solid var(--line);
    border-radius: 10px;
    padding: 12px;
    display: grid;
    gap: 8px;
  }
  .quay.off {
    background: var(--surface-2);
  }
  .quay-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .quay-head h3 {
    font-size: 1rem;
    color: var(--ink);
  }
  .current-type {
    display: flex;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
    margin-bottom: 8px;
  }
  .lbl {
    font-size: 0.9rem;
    font-weight: 500;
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
</style>
