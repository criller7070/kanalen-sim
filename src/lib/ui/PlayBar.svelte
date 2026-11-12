<!--
  Play the day (spec §6.4): play/pause, the time-lapse speed, a time slider over the day window and the clock.
  It only drives the clock; what the sheet shows comes from stateAt(day, clock.t).
  Keyboard (on the sheet): space plays and pauses, ←/→ jump 15 minutes.
-->
<script lang="ts">
  import { SPEEDS, type Clock, type Window } from '$lib/app/clock.svelte';
  import { formatClock } from '$lib/model/schedule';

  interface Props {
    clock: Clock;
    window: Window;
    /** What is happening now, e.g. "Thyborøn · charging". */
    caption?: string;
  }

  let { clock, window: w, caption = '' }: Props = $props();

  /** Midnight at the end of the window reads 24:00, not "00:00 +1d". */
  const end = (t: number) => (t === 24 * 60 ? '24:00' : formatClock(t));
  const p = $derived(`${((Math.min(w.to, Math.max(w.from, clock.t)) - w.from) / Math.max(1, w.to - w.from)) * 100}%`);
</script>

<div class="playbar" role="group" aria-label="Play the day">
  <button type="button" class="play" aria-pressed={clock.playing} aria-label={clock.playing ? 'Pause' : 'Play the day'} title="Space" onclick={() => clock.toggle()}>
    <svg viewBox="0 0 16 16" aria-hidden="true">
      {#if clock.playing}
        <rect x="3.5" y="2.5" width="3" height="11" /><rect x="9.5" y="2.5" width="3" height="11" />
      {:else}
        <path d="M4.5 2.5 13.5 8 4.5 13.5Z" />
      {/if}
    </svg>
  </button>

  <output class="time">{formatClock(clock.t)}</output>

  <div class="seg" role="group" aria-label="Time-lapse speed">
    {#each SPEEDS as s (s)}
      <button type="button" aria-pressed={clock.speed === s} title="{s} minutes of the day per real minute" onclick={() => (clock.speed = s)}>×{s}</button>
    {/each}
  </div>

  <span class="cap">{caption}</span>

  <div class="slider">
    <input
      type="range"
      min={w.from}
      max={w.to}
      step="1"
      value={clock.t}
      style:--p={p}
      aria-label="Time of day"
      aria-valuetext={formatClock(clock.t)}
      oninput={(e) => clock.seek(e.currentTarget.valueAsNumber)}
    />
    <div class="ticks"><span>{formatClock(w.from)}</span><span>{end(w.to)}</span></div>
  </div>
</div>

<style>
  .playbar {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    grid-template-rows: auto auto auto;
    align-items: center;
    column-gap: 0.625rem;
    width: 18rem;
  }

  .play {
    grid-row: 1 / 3;
    width: 2.125rem;
    height: 2.125rem;
    display: grid;
    place-items: center;
    padding: 0;
    border: 1.5px solid var(--ink);
    border-radius: 50%;
    background: var(--paper);
    cursor: pointer;
    transition: background-color var(--motion);
  }

  .play svg {
    width: 0.875rem;
    height: 0.875rem;
    fill: var(--ink);
  }

  .play:hover {
    background: var(--paper-2);
  }

  .time {
    font: 600 1.5rem/1 var(--text);
    font-variant-numeric: tabular-nums;
    color: var(--ink);
  }

  .cap {
    grid-column: 2 / 4;
    margin-top: 0.1875rem;
    font-size: 0.75rem;
    color: var(--ink-2);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .seg {
    display: flex;
    border: 1px solid var(--ink);
    align-self: start;
    margin-top: 0.125rem;
  }

  .seg button {
    font: 600 0.6875rem/1 var(--label);
    letter-spacing: 0.04em;
    background: none;
    border: 0;
    border-left: 1px solid var(--ink);
    padding: 0.25rem 0.3125rem;
    color: var(--ink);
    cursor: pointer;
    transition:
      background-color var(--motion),
      color var(--motion);
  }

  .seg button:first-child {
    border-left: 0;
  }

  .seg button[aria-pressed='true'] {
    background: var(--ink);
    color: var(--on-ink);
  }

  .seg button:hover:not([aria-pressed='true']) {
    background: var(--paper-2);
  }

  .seg button:focus-visible {
    outline-offset: -4px;
  }

  .slider {
    grid-column: 1 / -1;
  }

  input[type='range'] {
    -webkit-appearance: none;
    appearance: none;
    width: 100%;
    height: 1.125rem;
    background: transparent;
    margin: 0.25rem 0 0;
    cursor: pointer;
  }

  input[type='range']::-webkit-slider-runnable-track {
    height: 2px;
    background:
      linear-gradient(var(--ink), var(--ink)) 0 / var(--p, 50%) 100% no-repeat,
      var(--hair);
  }

  input[type='range']::-webkit-slider-thumb {
    -webkit-appearance: none;
    width: 0.75rem;
    height: 1rem;
    margin-top: -0.45rem;
    background: var(--ink);
    clip-path: polygon(50% 100%, 0 0, 100% 0);
  }

  input[type='range']::-moz-range-track {
    height: 2px;
    background: var(--hair);
  }

  input[type='range']::-moz-range-progress {
    height: 2px;
    background: var(--ink);
  }

  input[type='range']::-moz-range-thumb {
    width: 0.75rem;
    height: 1rem;
    border: 0;
    border-radius: 0;
    background: var(--ink);
    clip-path: polygon(50% 100%, 0 0, 100% 0);
  }

  input[type='range']:focus-visible {
    outline: 2px solid var(--sea);
    outline-offset: 3px;
  }

  .ticks {
    display: flex;
    justify-content: space-between;
    font-size: 0.6875rem;
    color: var(--ink-2);
  }
</style>
