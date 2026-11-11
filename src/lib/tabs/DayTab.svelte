<script lang="ts">
  import Select, { Option } from '@smui/select';
  import Textfield from '@smui/textfield';
  import Button, { Label, Icon } from '@smui/button';
  import DataTable, { Head, Body, Row, Cell } from '@smui/data-table';
  import Knob from '$lib/components/Knob.svelte';
  import Toggle from '$lib/components/Toggle.svelte';
  import Stat from '$lib/components/Stat.svelte';
  import LineChart from '$lib/components/LineChart.svelte';
  import { sim } from '$lib/sim.svelte';
  import { SLACK_HEADWAY_MIN, TIMETABLE, type DayTypeId } from '$lib/defaults';
  import { formatTime } from '$lib/model';
  import { download, tripsCsv } from '$lib/csv';
  import { num, pct } from '$lib/format';

  const p = $derived(sim.p);
  const d = $derived(sim.day);
  const t = $derived(d.totals);
  const dayTypes: { id: DayTypeId; label: string }[] = [
    ...Object.values(TIMETABLE).map((x) => ({ id: x.id, label: `${x.label} (${x.departures.length} round trips, ${x.daysPerYear} days/yr)` })),
    { id: 'custom', label: 'Custom' }
  ];

  const minPoint = $derived(d.soc.reduce((m, x) => (x.soc_pct < m.soc_pct ? x : m), d.soc[0] ?? { t: 0, soc_pct: 0 }));
  const xMin = $derived(Math.floor(((d.departures[0] ?? 360) - 15) / 60) * 60);
  const xMax = $derived(Math.ceil(((d.legs.at(-1)?.arrive ?? 1080) + 15) / 60) * 60);
  const hours = (m: number) => `${num(Math.floor(m / 60))} h ${num(Math.round(m % 60))} min`;

  function exportCsv() {
    download(`kanalen-trips-${p.dayType}.csv`, tripsCsv(d));
  }
</script>

<div class="tab-body">
  <div class="cols-2">
    <section class="card">
      <h2><span class="material-icons" aria-hidden="true">event</span>Timetable</h2>
      <Select variant="outlined" label="Day type" bind:value={sim.p.dayType}>
        {#each dayTypes as dt (dt.id)}
          <Option value={dt.id}>{dt.label}</Option>
        {/each}
      </Select>
      {#if p.dayType === 'custom'}
        <div class="times">
          <Textfield variant="outlined" type="time" label="First departure (Thyborøn)" bind:value={sim.p.customFirst} />
          <Textfield variant="outlined" type="time" label="Last departure (Thyborøn)" bind:value={sim.p.customLast} />
        </div>
        <Knob k="customHeadway_min" />
      {:else}
        <p class="note deps">
          Thyborøn departures: {TIMETABLE[p.dayType].departures.join(' · ')}
        </p>
      {/if}
      <Knob k="aggerOffset_min" />
    </section>

    <section class="card">
      <h2><span class="material-icons" aria-hidden="true">slow_motion_video</span>Slow when there's slack</h2>
      <p class="card-sub">
        Round trips whose next Thyborøn departure is at least {SLACK_HEADWAY_MIN} min away sail at the slow speed; the
        40-minute peaks keep the cruise speed ({num(p.cruiseSpeed_kn, 1)} kn).
      </p>
      <Toggle k="slowWhenSlack" text="Sail slower in hourly service" />
      <Knob k="slowSpeed_kn" disabled={!p.slowWhenSlack} />
    </section>
  </div>

  <section class="card">
    <h2><span class="material-icons" aria-hidden="true">insights</span>The day in numbers</h2>
    <div class="stats">
      <Stat label="Electric share" value={pct(t.electricShare, 1)} sub={`${num(t.electric_kWh)} of ${num(t.demand_kWh)} kWh`} tone={t.electricShare >= 0.995 ? 'ok' : undefined} />
      <Stat label="Diesel" value={`${num(t.dieselLitres)} l`} sub={`${num(t.diesel_kWh)} kWh from the generators`} tone={t.diesel_kWh > 0.05 ? 'warn' : 'ok'} />
      <Stat label="Lowest SOC" value={`${num(t.minSoc_pct, 1)} %`} sub={`ends the day at ${num(t.endSoc_pct, 0)} %`} />
      <Stat label="Charged at Thyborøn" value={`${num(t.charged_kWh.thyboron)} kWh`} sub={`+ ${num(t.shoreToLoad_kWh.thyboron)} kWh straight to the dock load`} />
      <Stat label="Charged at Agger" value={`${num(t.charged_kWh.agger)} kWh`} sub={`+ ${num(t.shoreToLoad_kWh.agger)} kWh straight to the dock load`} />
      <Stat label="Bought from the grid" value={`${num(t.grid_kWh)} kWh`} sub={`incl. ${num(t.overnightGrid_kWh)} kWh overnight`} />
      <Stat
        label="Overnight charge"
        value={d.overnight.ok ? 'OK' : 'Too short'}
        sub={d.overnight.power_kW > 0
          ? `needs ${hours(d.overnight.needed_min)} of ${hours(d.overnight.available_min)} at ${num(d.overnight.power_kW)} kW`
          : 'no charger at Thyborøn'}
        tone={d.overnight.ok ? 'ok' : 'warn'}
      />
      <Stat
        label="Late departures"
        value={String(t.lateDepartures)}
        sub={t.lateDepartures ? `up to ${num(t.maxLate_min, 1)} min · try ≥ ${d.suggestedHeadway_min} min headway` : `${t.crossings} crossings on time`}
        tone={t.lateDepartures ? 'err' : 'ok'}
      />
    </div>
  </section>

  <section class="card">
    <h2><span class="material-icons" aria-hidden="true">battery_5_bar</span>Battery state of charge through the day</h2>
    <p class="card-sub">Shaded: the {p.socMin_pct}–{p.socMax_pct} % band the battery is allowed to use. At the floor the diesel generators take over.</p>
    {#if d.soc.length}
      <LineChart
        ariaLabel="Battery state of charge through the day"
        series={[{ label: 'SOC', data: d.soc.map((x) => ({ x: x.t, y: x.soc_pct })) }]}
        xTitle="Time of day"
        yTitle="State of charge (%)"
        {xMin}
        {xMax}
        xStep={60}
        yMin={0}
        yMax={100}
        xTick={(v) => (v % 60 === 0 ? formatTime(v) : '')}
        yTick={(v) => `${v}`}
        band={{ from: p.socMin_pct, to: p.socMax_pct }}
        refLines={[
          { y: p.socMax_pct, label: `max ${p.socMax_pct} %` },
          { y: p.socMin_pct, label: `min ${p.socMin_pct} %` }
        ]}
        marker={{ x: minPoint.t, y: minPoint.soc_pct, label: `lowest ${num(minPoint.soc_pct, 0)} % at ${formatTime(minPoint.t)}`, below: true }}
        tooltipTitle={(x) => formatTime(x)}
        tooltipValue={(y) => `${num(y, 1)} % SOC`}
        height={280}
      />
    {:else}
      <p class="note">No departures to simulate.</p>
    {/if}
  </section>

  <section class="card">
    <div class="table-head">
      <h2><span class="material-icons" aria-hidden="true">table_rows</span>Crossing by crossing</h2>
      <Button variant="outlined" onclick={exportCsv} disabled={!d.legs.length}>
        <Icon class="material-icons">download</Icon>
        <Label>Export CSV</Label>
      </Button>
    </div>
    <div class="trips">
      <DataTable table$aria-label="Crossing by crossing simulation" style="width: 100%">
        <Head>
          <Row>
            <Cell numeric>#</Cell>
            <Cell>Route</Cell>
            <Cell>Departs</Cell>
            <Cell>Arrives</Cell>
            <Cell numeric>kn</Cell>
            <Cell numeric>kWh</Cell>
            <Cell numeric>SOC dep.</Cell>
            <Cell numeric>SOC arr.</Cell>
            <Cell numeric>Dock min</Cell>
            <Cell numeric>Charged kWh</Cell>
            <Cell numeric>Diesel kWh</Cell>
            <Cell numeric>SOC next</Cell>
          </Row>
        </Head>
        <Body>
          {#each d.legs as l (l.n)}
            <Row class={l.diesel_kWh > 0.05 ? 'diesel' : l.late_min > 0.01 ? 'late' : ''}>
              <Cell numeric>{l.n}</Cell>
              <Cell>{l.from} → {l.to}</Cell>
              <Cell>
                {formatTime(l.depart)}{#if l.late_min > 0.01}<span class="late-tag"> +{num(l.late_min, 0)}</span>{/if}
              </Cell>
              <Cell>{formatTime(l.arrive)}</Cell>
              <Cell numeric>{num(l.speed_kn, 1)}</Cell>
              <Cell numeric>{num(l.energy_kWh, 1)}</Cell>
              <Cell numeric>{num(l.socDep_pct, 0)} %</Cell>
              <Cell numeric>{num(l.socArr_pct, 0)} %</Cell>
              <Cell numeric>{l.n === d.legs.length ? 'night' : num(l.dock_min, 1)}</Cell>
              <Cell numeric>{num(l.charged_kWh, 1)}</Cell>
              <Cell numeric>{l.diesel_kWh > 0.05 ? num(l.diesel_kWh, 1) : '–'}</Cell>
              <Cell numeric>{num(l.socNext_pct, 0)} %</Cell>
            </Row>
          {/each}
        </Body>
      </DataTable>
    </div>
  </section>
</div>

<style>
  .times {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 160px), 1fr));
    gap: 12px;
    margin-top: 12px;
  }
  .times :global(.mdc-text-field) {
    width: 100%;
  }
  .deps {
    margin: 10px 0 4px;
    font-variant-numeric: tabular-nums;
  }
  .table-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
    margin-bottom: 12px;
  }
  .table-head h2 {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .table-head h2 .material-icons {
    font-size: 20px;
    color: var(--primary);
  }
  .trips {
    overflow-x: auto;
    max-height: 560px;
    overflow-y: auto;
  }
  .trips :global(.mdc-data-table) {
    border-color: var(--line);
  }
  .trips :global(.mdc-data-table__row),
  .trips :global(.mdc-data-table__header-row) {
    height: 36px;
  }
  .trips :global(.mdc-data-table__cell),
  .trips :global(.mdc-data-table__header-cell) {
    padding: 0 10px;
    height: 36px;
    font-variant-numeric: tabular-nums;
  }
  .trips :global(.mdc-data-table__header-cell) {
    position: sticky;
    top: 0;
    z-index: 1;
    background: var(--surface-2);
  }
  .trips :global(tr.diesel) {
    background: var(--warn-bg);
  }
  .trips :global(tr.late) {
    background: var(--err-bg);
  }
  .late-tag {
    color: var(--err);
    font-weight: 500;
  }
</style>
