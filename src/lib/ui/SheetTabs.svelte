<script lang="ts">
  import { app, SHEETS } from '$lib/app/state.svelte';
</script>

<nav class="tabs" aria-label="Sheets">
  {#each SHEETS as s (s.id)}
    <button type="button" aria-current={app.sheet === s.id ? 'page' : undefined} onclick={() => app.go(s.id)}>{s.label}</button>
  {/each}
</nav>

<style>
  .tabs {
    display: flex;
    align-self: flex-start;
    border: 1px solid var(--ink);
    background: var(--paper);
  }

  button {
    font: 600 0.875rem/1 var(--label);
    letter-spacing: 0.07em;
    text-transform: uppercase;
    padding: 0.5rem 0.875rem;
    color: var(--ink);
    background: none;
    border: 0;
    border-left: 1px solid var(--ink);
    cursor: pointer;
    white-space: nowrap;
    transition: background-color var(--motion);
  }

  button:first-child {
    border-left: 0;
  }

  button[aria-current='page'] {
    background: var(--ink);
    color: var(--on-ink);
    cursor: default;
  }

  button:not([aria-current]):hover {
    background: var(--paper-2);
  }

  button:focus-visible {
    outline-offset: -4px;
  }
</style>
