<!--
  The Assumptions & sources sheet (spec §5): every fixed value with its unit, source, status and who can confirm it,
  drawn as a schedule table; the formulas; the model's limitations; and the not-a-regulatory-assessment statement.
  Read-only, and nothing to do with the chosen scenario, so there is no verdict plate here.
-->
<script lang="ts">
  import { GROUPS, NOT_REGULATORY, STATUS_LABEL } from '$lib/model/assumptions';
  import { SITE_ASSUMPTIONS, SITE_FORMULAS, SITE_LIMITATIONS, SITE_SUPPLIERS } from '$lib/app/site';
  import Sheet from '../Sheet.svelte';
  import Notes, { type Note } from '../Notes.svelte';

  const groups = GROUPS.map((g) => ({ name: g, rows: SITE_ASSUMPTIONS.filter((a) => a.group === g) }));

  const noteKeys: Note[] = [
    { n: 1, text: "Every value is read from the model's defaults.ts, or from the group's numbers sheet where it has one" },
    { n: 2, text: 'Where each source wins over another: docs/sources.md' }
  ];
</script>

<Sheet title="Assumptions & sources" subtitle="every fixed value, where it comes from, and how sure we are">
  <div class="assumptions">
    <section class="table" aria-labelledby="as-table">
      <div class="cap">
        <h2 id="as-table" class="lbl">Fixed values<sup class="ref">1</sup></h2>
        <p class="legend">
          <span class="badge measured">Measured</span> the ferry's own logs
          <span class="badge source">Source</span> a document or the group's decision
          <span class="badge assumption">Assumption</span> our estimate
          <span class="badge unknown">Unknown</span> not yet obtained
        </p>
      </div>
      <!-- A scrolling region has to be reachable by keyboard to be scrolled by it. -->
      <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
      <div class="scroll" tabindex="0" role="region" aria-label="Assumptions and sources, scrolls">
        <table>
          <thead>
            <tr>
              <th scope="col" class="c-label">Value</th>
              <th scope="col" class="c-value">Figure</th>
              <th scope="col" class="c-source">Source</th>
              <th scope="col" class="c-status">Status</th>
              <th scope="col" class="c-confirm">Confirm with</th>
            </tr>
          </thead>
          {#each groups as g (g.name)}
            <tbody>
              <tr class="group"><th scope="colgroup" colspan="5" class="lbl">{g.name}</th></tr>
              {#each g.rows as a (a.key)}
                <tr class:unknown={a.status === 'unknown'}>
                  <th scope="row" class="c-label">{a.label}</th>
                  <td class="c-value">{a.value}</td>
                  <td class="c-source">{a.source}</td>
                  <td class="c-status"><span class="badge {a.status}">{STATUS_LABEL[a.status]}</span></td>
                  <td class="c-confirm">{a.confirmWith ?? ''}</td>
                </tr>
              {/each}
            </tbody>
          {/each}
          <tbody>
            <tr class="group"><th scope="colgroup" colspan="5" class="lbl">Charging equipment</th></tr>
            {#each SITE_SUPPLIERS as s (s.name)}
              <tr class:unknown={s.price.startsWith('Unknown')}>
                <th scope="row" class="c-label">{s.name}</th>
                <td class="c-value">{s.facts.join(' · ')}. Price: {s.price}</td>
                <td class="c-source">{s.role}</td>
                <td class="c-status"><span class="badge source">Source</span></td>
                <td class="c-confirm"></td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </section>

    <aside class="side">
      <section aria-labelledby="as-formulas">
        <h2 id="as-formulas" class="lbl">Formulas</h2>
        <dl>
          {#each SITE_FORMULAS as f (f.name)}
            <div>
              <dt>{f.name}</dt>
              <dd>{f.formula}</dd>
            </div>
          {/each}
        </dl>
      </section>
      <section aria-labelledby="as-limits">
        <h2 id="as-limits" class="lbl">What the model does not do<sup class="ref">2</sup></h2>
        <ul>
          {#each SITE_LIMITATIONS as l (l)}<li>{l}</li>{/each}
        </ul>
      </section>
      <p class="statement"><b>{NOT_REGULATORY}</b> These are estimates for a discussion, not figures anyone has approved.</p>
    </aside>
  </div>

  {#snippet notes()}
    <Notes keys={noteKeys} />
  {/snippet}
</Sheet>

<style>
  .assumptions {
    position: absolute;
    inset: 0;
    display: grid;
    grid-template-columns: minmax(0, 1fr) 31%;
    border-top: 1.5px solid var(--ink);
    margin-top: 0.5rem;
  }

  .table {
    position: relative;
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    min-width: 0;
    min-height: 0;
    padding: 0.625rem 0 0 1.625rem;
  }

  .cap {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 1rem;
    padding-right: 1.125rem;
  }

  h2 {
    margin: 0;
    font-size: 1rem;
    letter-spacing: 0.08em;
    color: var(--ink);
  }

  .legend {
    margin: 0;
    font-size: 0.75rem;
    color: var(--ink-2);
    white-space: nowrap;
  }

  .legend .badge {
    margin-left: 0.625rem;
    margin-right: 0.25rem;
  }

  .scroll {
    min-height: 0;
    margin-top: 0.375rem;
    padding-right: 1.125rem;
    overflow: auto;
    scrollbar-width: thin;
    scrollbar-color: var(--hair) transparent;
  }

  .scroll:focus-visible {
    outline: 2px solid var(--sea);
    outline-offset: -2px;
  }

  table {
    width: 100%;
    border-collapse: collapse;
    table-layout: fixed;
    font-size: 0.75rem;
    line-height: 1.3;
  }

  thead th {
    position: sticky;
    top: 0;
    z-index: 1;
    padding: 0.25rem 0.5rem 0.25rem 0;
    background: var(--paper);
    border-bottom: 1.5px solid var(--ink);
    text-align: left;
    font: 600 0.6875rem/1.2 var(--label);
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--ink-2);
  }

  td,
  tbody th[scope='row'] {
    padding: 0.25rem 0.5rem 0.25rem 0;
    border-bottom: 1px solid var(--hair-2);
    text-align: left;
    vertical-align: top;
    font-weight: 400;
    color: var(--ink);
  }

  tbody th[scope='row'] {
    font-weight: 600;
  }

  .group th {
    padding: 0.5rem 0 0.1875rem;
    text-align: left;
    font-size: 0.75rem;
    letter-spacing: 0.08em;
    color: var(--ink);
    border-bottom: 1px solid var(--ink);
  }

  td.c-source {
    color: var(--ink-2);
  }

  tr.unknown td.c-value {
    font-style: italic;
    color: var(--ink-2);
  }

  .c-label {
    width: 21%;
  }

  .c-value {
    width: 29%;
  }

  .c-source {
    width: 29%;
  }

  .c-status {
    width: 9%;
  }

  .c-confirm {
    width: 12%;
  }

  .badge {
    display: inline-block;
    padding: 0 0.375rem;
    border: 1px solid var(--ink-2);
    font: 600 0.625rem/1.5 var(--label);
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--ink-2);
    white-space: nowrap;
  }

  .badge.measured {
    border-color: var(--ink);
    color: var(--ink);
  }

  .badge.assumption {
    border-color: var(--amber);
    color: #a9531b;
  }

  .badge.unknown {
    border-color: var(--amber);
    border-style: dashed;
    color: #a9531b;
  }

  .side {
    min-width: 0;
    min-height: 0;
    overflow: auto;
    padding: 0.75rem 1.625rem 0.5rem 1.125rem;
    border-left: 1px solid var(--ink);
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    scrollbar-width: thin;
    scrollbar-color: var(--hair) transparent;
  }

  .side section {
    padding-bottom: 0.625rem;
    border-bottom: 1px solid var(--hair);
  }

  dl {
    margin: 0.375rem 0 0;
  }

  dl > div {
    padding: 0.25rem 0;
    border-bottom: 1px solid var(--hair-2);
  }

  dt {
    font-size: 0.75rem;
    font-weight: 600;
    color: var(--ink);
  }

  dd {
    margin: 0.0625rem 0 0;
    font-size: 0.75rem;
    line-height: 1.3;
    color: var(--ink-2);
    font-variant-numeric: tabular-nums;
  }

  ul {
    margin: 0.375rem 0 0;
    padding: 0 0 0 1rem;
    font-size: 0.75rem;
    line-height: 1.35;
    color: var(--ink-2);
  }

  li + li {
    margin-top: 0.1875rem;
  }

  .statement {
    margin: 0;
    padding: 0.5rem 0.75rem;
    border: 1.5px solid var(--ink);
    font-size: 0.8125rem;
    color: var(--ink);
  }

  .ref {
    color: var(--sea);
    font-size: 0.625rem;
    margin-left: 0.125rem;
  }
</style>
