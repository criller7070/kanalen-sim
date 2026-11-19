<!--
  The Economy sheet (spec §9), left to right: the estimates that need no price, each with what it is worked out from;
  every price the business case needs, "Unknown – ask …" until it has a source; and the business case itself, with the
  break-even chart once everything but the battery and diesel prices has a source. Unknown stays unknown: nothing here
  substitutes a price (CLAUDE.md rule 2).
-->
<script lang="ts">
  import { app } from '$lib/app/state.svelte';
  import { businessCase, estimates, num, priceInputs, type Figure } from '$lib/app/format';
  import { UI_DAY_TYPES, WEATHER } from '$lib/model/defaults';
  import { breakEvenCurve, breakEvenDrawable } from '$lib/model/economy';
  import { SITE_SUPPLIERS } from '$lib/app/site';
  import Sheet from '../Sheet.svelte';
  import Verdict from '../Verdict.svelte';
  import Notes, { type Note } from '../Notes.svelte';
  import LineChart, { type Series } from '../chart/LineChart.svelte';
  import { niceAxis } from '../chart/whatif';

  const b = $derived(app.b);
  const e = $derived(app.economyB);
  const dayLabel = $derived(UI_DAY_TYPES.find((d) => d.id === b.dayType)?.label.toLowerCase() ?? '');
  const subtitle = $derived(`Thyborøn – Agger · ${dayLabel}, ${WEATHER[b.weather].label.toLowerCase()} · your scenario, ex VAT`);

  const estimated = $derived(estimates(e, b));
  const prices = $derived(priceInputs(b));
  const allKnown = $derived(prices.every((f) => f.known));
  const business = $derived(businessCase(e));
  const bothKnown = $derived(b.batteryPrice_eurPerKWh !== null && b.dieselPrice_krPerL !== null);
  const drawable = $derived(breakEvenDrawable(b));

  // --- Break-even chart: x = battery price, y = the diesel price that pays back in the loan period ---
  const FROM = 300;
  const TO = 1000;
  const curve = $derived(breakEvenCurve(b, app.yearB.electricShare, FROM, TO).filter((c) => Number.isFinite(c.dieselPrice_krPerL)));
  const series = $derived<Series[]>([{ points: curve.map((c) => [c.batteryPrice_eurPerKWh, c.dieselPrice_krPerL]), stroke: 'var(--ink)' }]);
  const marker = $derived(
    bothKnown && b.batteryPrice_eurPerKWh! >= FROM && b.batteryPrice_eurPerKWh! <= TO
      ? { x: b.batteryPrice_eurPerKWh!, y: b.dieselPrice_krPerL!, label: 'Your prices' }
      : undefined
  );
  const yAxis = $derived({
    ...niceAxis(Math.max(0, ...curve.map((c) => c.dieselPrice_krPerL), marker ? marker.y * 1.1 : 0), 4),
    format: (v: number) => num(v)
  });
  const xAxis = { min: FROM, max: TO, ticks: [300, 400, 500, 600, 700, 800, 900, 1000], format: (v: number) => num(v) };
  const first = $derived(curve[0]);
  const last = $derived(curve.at(-1));

  const noteKeys: Note[] = [
    { n: 1, text: 'Estimates: onboard daily log, Oct 2026; CO₂: Energistyrelsen' },
    { n: 2, text: 'Break-even: net investment ÷ loan years' },
    { n: 3, text: 'Suppliers: Zinus and Alpitronic data' }
  ];
</script>

{#snippet rows(list: Figure[], cls = '')}
  <dl class={cls}>
    {#each list as f (f.label)}
      <div class:unknown={!f.known}>
        <dt>{f.label}</dt>
        <dd>{f.value}</dd>
        {#if f.basis}<dd class="basis">{f.basis}</dd>{/if}
      </div>
    {/each}
  </dl>
{/snippet}

<Sheet title="Economy" {subtitle}>
  {#snippet aside()}
    <Verdict v={app.verdictB} todayShare={app.dayToday.totals.electricShare} dieselSavedPerYear_L={e.dieselAvoided_L} />
  {/snippet}

  <div class="economy">
    <div class="top">
      <section class="know" aria-labelledby="ec-know">
        <h2 id="ec-know" class="lbl">Estimates<sup class="ref">1</sup></h2>
        <p class="lead">They need no price. None is measured over a whole year, so each says what it is worked out from.</p>
        {@render rows(estimated)}
      </section>

      <section class="inputs" aria-labelledby="ec-inputs">
        <h2 id="ec-inputs" class="lbl">{allKnown ? 'Prices' : "What we don't know yet"}</h2>
        <p class="lead">
          {#if allKnown}Every price the business case needs.{:else}A business case needs these prices. Without a source we can't stand by a number, so each one says who can tell us.{/if}
        </p>
        {@render rows(prices, 'small')}
      </section>

      <section class="case" aria-labelledby="ec-case">
        <h2 id="ec-case" class="lbl">Business case</h2>
        <p class="lead">{e.unknown.length ? "Each figure waits for the prices we don't have yet." : 'Worked out from the prices beside it.'}</p>
        {@render rows(business)}
        <h2 class="lbl second">Break-even<sup class="ref">2</sup></h2>
        {#if curve.length}
          <p class="lead">Diesel price needed for a {b.loanYears}-year payback, for each battery price. Prices above the line pay back in time.</p>
          <div class="cap lbl"><span>Diesel price, kr per litre</span></div>
          <div class="plot">
            <LineChart {series} x={xAxis} y={yAxis} {marker} label="The diesel price needed for a {b.loanYears}-year payback, against the battery price" />
          </div>
          <p class="xlabel lbl">Battery price, € per kWh</p>
          <p class="note">
            {#if first && last}The line runs from {num(first.dieselPrice_krPerL, 1)} kr per litre at €{num(first.batteryPrice_eurPerKWh)} per kWh to {num(last.dieselPrice_krPerL, 1)} kr per litre at €{num(last.batteryPrice_eurPerKWh)}.{/if}
            {#if !bothKnown}Without both prices there is no marker.{/if}
          </p>
        {:else if drawable}
          <p class="note">No break-even line: this scenario invests nothing or saves no diesel.</p>
        {:else}
          <p class="note">
            Not drawn yet. Once everything but the battery and diesel prices has a source, it shows the diesel price needed to pay the investment
            back within the loan, for each battery price.
          </p>
        {/if}
      </section>
    </div>

    <section class="suppliers" aria-label="Charging equipment">
      {#each SITE_SUPPLIERS as s (s.name)}
        <article>
          <h3 class="lbl">{s.name}{#if s === SITE_SUPPLIERS[0]}<sup class="ref">3</sup>{/if}</h3>
          <p class="role">{s.role}</p>
          <p class="facts">{s.facts.join(' · ')}</p>
          <p class="price" class:unknown={s.price.startsWith('Unknown')}><span class="lbl">Price</span> {s.price}</p>
        </article>
      {/each}
    </section>
  </div>

  {#snippet notes()}
    <Notes keys={noteKeys} />
  {/snippet}
</Sheet>

<style>
  .economy {
    position: absolute;
    inset: 0;
    display: grid;
    grid-template-rows: minmax(0, 1fr) 9.75rem;
    border-top: 1.5px solid var(--ink);
    margin-top: 0.5rem;
  }

  .top {
    display: grid;
    grid-template-columns: 28% 36% minmax(0, 1fr);
    min-height: 0;
  }

  .top > section {
    position: relative;
    min-width: 0;
    min-height: 0;
    padding: 0.625rem 1.125rem 0.5rem;
    border-left: 1px solid var(--ink);
  }

  .top > section:first-child {
    border-left: 0;
    padding-left: 1.625rem;
  }

  .top > section:last-child {
    padding-right: 1.625rem;
  }

  h2,
  h3 {
    margin: 0;
    letter-spacing: 0.08em;
    color: var(--ink);
  }

  h2 {
    font-size: 1rem;
  }

  h3 {
    margin-top: 0.625rem;
    font-size: 0.75rem;
    color: var(--ink-2);
  }

  .second {
    margin-top: 0.875rem;
    padding-top: 0.5rem;
    border-top: 1px solid var(--hair);
  }

  .lead {
    margin: 0.125rem 0 0.375rem;
    font-size: 0.8125rem;
    color: var(--ink-2);
  }

  dl {
    margin: 0.25rem 0 0;
  }

  dl > div {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 0.75rem;
    padding: 0.25rem 0;
    border-bottom: 1px solid var(--hair-2);
    font-size: 0.875rem;
  }

  dt {
    color: var(--ink-2);
  }

  dd {
    margin: 0;
    text-align: right;
    font-weight: 600;
    color: var(--ink);
    font-variant-numeric: tabular-nums;
  }

  .unknown dd {
    font-weight: 400;
    font-style: italic;
    color: var(--ink-2);
  }

  /* An estimate's basis: its own line under the label and the figure. */
  dl > div:has(.basis) {
    flex-wrap: wrap;
    row-gap: 0;
  }

  dd.basis {
    flex-basis: 100%;
    text-align: left;
    font-size: 0.71875rem;
    font-weight: 400;
    line-height: 1.25;
    color: var(--ink-2);
    font-variant-numeric: normal;
  }

  dl.small > div {
    padding: 0.125rem 0;
    font-size: 0.78125rem;
  }

  /* The business case on top, the break-even below it taking what is left. */
  .case {
    display: flex;
    flex-direction: column;
  }

  .case .plot {
    flex: 1 1 auto;
  }

  .cap {
    display: flex;
    justify-content: space-between;
    gap: 0.75rem;
    margin-top: 0.25rem;
    font-size: 0.6875rem;
    letter-spacing: 0.08em;
    color: var(--ink-2);
  }

  .plot {
    position: relative;
    min-height: 6rem;
  }

  .xlabel {
    margin: 0.125rem 0 0;
    text-align: right;
    font-size: 0.6875rem;
    letter-spacing: 0.08em;
    color: var(--ink-2);
  }

  .note {
    margin: 0.25rem 0 0;
    font-size: 0.75rem;
    line-height: 1.3;
    color: var(--ink-2);
  }

  .suppliers {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    border-top: 1.5px solid var(--ink);
  }

  .suppliers article {
    min-width: 0;
    padding: 0.5rem 1.125rem;
    border-left: 1px solid var(--ink);
  }

  .suppliers article:first-child {
    border-left: 0;
    padding-left: 1.625rem;
  }

  .suppliers article:last-child {
    padding-right: 1.625rem;
  }

  .suppliers h3 {
    margin-top: 0;
    font-size: 0.875rem;
    color: var(--ink);
  }

  .suppliers p {
    margin: 0.1875rem 0 0;
    font-size: 0.8125rem;
    line-height: 1.3;
    color: var(--ink-2);
  }

  .suppliers .facts {
    color: var(--ink);
    font-variant-numeric: tabular-nums;
  }

  .suppliers .price {
    color: var(--ink);
    font-weight: 600;
  }

  .suppliers .price .lbl {
    margin-right: 0.25rem;
    font-size: 0.6875rem;
    letter-spacing: 0.08em;
    color: var(--ink-2);
    font-weight: 400;
  }

  .suppliers .price.unknown {
    font-weight: 400;
    font-style: italic;
    color: var(--ink-2);
  }

  .ref {
    color: var(--sea);
    font-size: 0.625rem;
    margin-left: 0.125rem;
  }
</style>
