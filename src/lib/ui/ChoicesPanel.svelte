<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    open: boolean;
    onclose: () => void;
    children: Snippet;
  }

  let { open, onclose, children }: Props = $props();
</script>

<!-- Floats over the sheet's body: nothing moves, so the drawing keeps its size. Esc is handled by the sheet. -->
<div class="scrim" class:open aria-hidden="true" onclick={onclose}></div>
<aside class="panel" class:open inert={!open} aria-label="Your choices">
  <div class="head">
    <h2 class="lbl">Your choices</h2>
    <button type="button" class="close" aria-label="Close your choices" onclick={onclose}>
      <svg viewBox="0 0 14 14" aria-hidden="true"><path d="M9 2 4 7l5 5" /></svg>
    </button>
  </div>
  {@render children()}
</aside>

<style>
  .scrim {
    position: absolute;
    inset: 0;
    z-index: 4;
    background: rgb(11 42 60 / 0.16);
    opacity: 0;
    pointer-events: none;
    transition: opacity var(--motion);
  }

  .scrim.open {
    opacity: 1;
    pointer-events: auto;
  }

  .panel {
    position: absolute;
    z-index: 5;
    top: 0.75rem;
    bottom: 0.75rem;
    left: 0.75rem;
    width: 21rem;
    display: flex;
    flex-direction: column;
    min-height: 0;
    overflow-y: auto;
    background: var(--paper);
    border: 1.5px solid var(--ink);
    box-shadow:
      0 18px 40px -8px rgb(11 42 60 / 0.45),
      0 2px 6px rgb(11 42 60 / 0.15);
    translate: calc(-100% - 1.5rem) 0;
    opacity: 0;
    visibility: hidden;
    transition:
      translate var(--motion) ease,
      opacity var(--motion),
      visibility 0s linear var(--motion);
  }

  .panel.open {
    translate: 0 0;
    opacity: 1;
    visibility: visible;
    transition:
      translate var(--motion) ease,
      opacity var(--motion),
      visibility 0s;
  }

  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.875rem 1rem 0.625rem;
    border-bottom: 1px solid var(--ink);
  }

  h2 {
    margin: 0;
    font-size: 0.9375rem;
    letter-spacing: 0.08em;
    color: var(--ink);
  }

  .close {
    display: grid;
    place-items: center;
    width: 1.875rem;
    height: 1.875rem;
    padding: 0;
    background: none;
    border: 1px solid var(--ink);
    color: var(--ink);
    cursor: pointer;
    transition: background-color var(--motion);
  }

  .close:hover {
    background: var(--paper-2);
  }

  .close svg {
    width: 0.875rem;
    height: 0.875rem;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
  }
</style>
