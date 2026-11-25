<script lang="ts">
  import type { Snippet } from 'svelte';
  import SheetTabs from './SheetTabs.svelte';
  import Footer from './Footer.svelte';

  interface Props {
    /** The sheet's name, bold in the subtitle line ("A day on battery"). */
    title: string;
    /** The rest of the subtitle line ("Thyborøn – Agger · winter weekday, windy"). */
    subtitle?: string;
    /** Top right of the header: the verdict plate on the sheets that have one. */
    aside?: Snippet;
    /** Left of the tabs: a button that opens a panel ("Your choices" on The day). */
    tools?: Snippet;
    /** Floats over the whole frame (the "Your choices" side bar on The day). */
    overlay?: Snippet;
    /** Left of the footer: the keyed source notes. */
    notes?: Snippet;
    children: Snippet;
  }

  let { title, subtitle, aside, tools, overlay, notes, children }: Props = $props();

  const ROWS = ['A', 'B', 'C', 'D'];
  const COLS = [1, 2, 3, 4, 5, 6, 7, 8];
</script>

<div class="sheet">
  <div class="zones" aria-hidden="true">
    {#each ROWS as r, i (r)}<span class="row" style:top="{12 + i * 25}%">{r}</span>{/each}
    {#each COLS as c, i (c)}<span class="col" style:left="{6.25 + i * 12.5}%">{c}</span>{/each}
  </div>
  <div class="frame">
    <header>
      <div class="title">
        <h1>M/F Kanalen</h1>
        <p><b>{title}</b>{#if subtitle}{` · ${subtitle}`}{/if}</p>
        <div class="tabrow">
          {#if tools}{@render tools()}{/if}
          <SheetTabs />
        </div>
      </div>
      {#if aside}<div class="aside">{@render aside()}</div>{/if}
    </header>
    <main class="body">{@render children()}</main>
    <footer>
      {#if notes}{@render notes()}{/if}
      <Footer />
    </footer>
    {#if overlay}{@render overlay()}{/if}
  </div>
</div>

<style>
  .sheet {
    position: relative;
    width: 100rem;
    height: 56.25rem;
    margin: auto;
    top: 50%;
    translate: 0 -50%;
    background: var(--paper);
    box-shadow:
      0 2px 6px rgb(11 42 60 / 0.08),
      0 18px 40px -12px rgb(11 42 60 / 0.25);
    overflow: hidden;
  }

  .zones span {
    position: absolute;
    font: 600 0.625rem/1 var(--label);
    letter-spacing: 0.08em;
    color: var(--ink-2);
  }

  .zones .row {
    left: 0.2rem;
    margin-top: 0.75rem;
  }

  .zones .col {
    top: 0.1rem;
    margin-left: 0.75rem;
  }

  .frame {
    position: absolute;
    inset: 0.75rem;
    border: 1.5px solid var(--ink);
    display: grid;
    grid-template-rows: auto minmax(0, 1fr) auto;
    grid-template-columns: minmax(0, 1fr);
  }

  .frame::before {
    content: '';
    position: absolute;
    inset: 4px;
    border: 0.75px solid var(--ink);
    pointer-events: none;
  }

  header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 1.5rem;
    padding: 1.375rem 1.625rem 0;
  }

  .title {
    display: flex;
    flex-direction: column;
    gap: 0.875rem;
  }

  .tabrow {
    display: flex;
    align-items: flex-start;
    gap: 0.75rem;
  }

  h1 {
    margin: 0;
    font-weight: 600;
    font-size: 2.625rem;
    line-height: 1;
    letter-spacing: -0.01em;
  }

  .title p {
    margin: -0.375rem 0 0;
    font-size: 1.0625rem;
    color: var(--ink-2);
  }

  .title p b {
    color: var(--ink);
    font-weight: 600;
  }

  .body {
    position: relative;
    min-height: 0;
  }

  footer {
    display: flex;
    align-items: center;
    gap: 1.375rem;
    border-top: 1px solid var(--ink);
    padding: 0.4rem 0.875rem 0.45rem;
    font-size: 0.78125rem;
    color: var(--ink-2);
  }
</style>
