<script lang="ts">
  import type { Verdict } from '$lib/model/verdict';
  import { num, roundLitres, verdictLines } from '$lib/app/format';

  interface Props {
    v: Verdict;
    /** Today's ferry's share on battery on the same day, 0–1. */
    todayShare: number;
    dieselSavedPerYear_L: number;
  }

  let { v, todayShare, dieselSavedPerYear_L }: Props = $props();

  const lines = $derived(verdictLines(v.headline));
</script>

<div class="verdict" data-state={v.state} role="status" aria-live="polite">
  <div class="big">
    <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
      {#if v.state === 'battery'}
        <circle cx="15" cy="15" r="13.5" fill="none" stroke="var(--tick-ok)" stroke-width="2.5" />
        <path d="M8.5 15.5l4.2 4.2L21.8 10" fill="none" stroke="var(--tick-ok)" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" />
      {:else if v.state === 'diesel'}
        <path d="M15 2.8 28 26.2H2Z" fill="none" stroke="var(--amber)" stroke-width="2.5" stroke-linejoin="round" />
        <path d="M15 11v7.2" stroke="var(--amber)" stroke-width="2.8" stroke-linecap="round" />
        <circle cx="15" cy="22" r="1.7" fill="var(--amber)" />
      {:else}
        <circle cx="15" cy="15" r="13.5" fill="none" stroke="var(--red-on-ink)" stroke-width="2.5" />
        <path d="M10 10l10 10M20 10 10 20" stroke="var(--red-on-ink)" stroke-width="2.8" stroke-linecap="round" />
      {/if}
    </svg>
    <span>{lines.headline}</span>
  </div>
  {#if v.state === 'battery'}
    <p class="sub">All <b>{v.crossings} crossings</b> · <b>0 litres</b> of diesel today</p>
  {:else if v.state === 'diesel'}
    <p class="sub">{v.detail}</p>
  {:else}
    <p class="sub"><b>{lines.limit}.</b> {v.detail}</p>
  {/if}
  <p class="vs">
    <span>Today's ferry: <b>{num(todayShare * 100)} %</b> on battery</span>
    <span>Diesel saved: <b>about {num(roundLitres(dieselSavedPerYear_L))} l a year</b></span>
  </p>
</div>

<style>
  .verdict {
    background: var(--ink);
    color: var(--on-ink);
    padding: 0.75rem 1.25rem 0.7rem;
    min-width: 24.375rem;
    max-width: 34rem;
  }

  .big {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    font-weight: 700;
    font-size: 1.9375rem;
    line-height: 1.05;
    letter-spacing: -0.01em;
  }

  .big svg {
    flex: none;
    width: 1.875rem;
    height: 1.875rem;
  }

  p {
    margin: 0;
  }

  .sub {
    margin-top: 0.3rem;
    font-size: 0.9375rem;
    line-height: 1.3;
    color: var(--on-ink-2);
  }

  b {
    color: var(--on-ink);
    font-weight: 600;
  }

  .vs {
    display: flex;
    gap: 1.125rem;
    margin-top: 0.5rem;
    padding-top: 0.45rem;
    border-top: 1px solid rgb(255 255 255 / 0.22);
    font-size: 0.875rem;
    color: var(--on-ink-2);
  }
</style>
