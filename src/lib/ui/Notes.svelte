<script lang="ts" module>
  /** A keyed source note: figures elsewhere carry its number as a small sea-blue superscript. */
  export interface Note {
    n: number;
    text: string;
  }
</script>

<script lang="ts">

  let { keys }: { keys: Note[] } = $props();
</script>

<ol class="notes" aria-label="Sources">
  {#each keys as k (k.n)}
    <li><span class="key" aria-hidden="true">{k.n}</span><span class="visually-hidden">Note {k.n}: </span>{k.text}</li>
  {/each}
</ol>

<style>
  .notes {
    display: flex;
    gap: 1.375rem;
    margin: 0;
    padding: 0;
    list-style: none;
    min-width: 0;
    overflow: hidden;
  }

  li {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    min-width: 0;
  }

  .key {
    display: inline-grid;
    place-items: center;
    width: 0.9375rem;
    height: 0.9375rem;
    margin-right: 0.3rem;
    border: 1px solid var(--ink-2);
    font: 600 0.625rem/1 var(--label);
    color: var(--ink);
    vertical-align: 0.05rem;
  }
</style>
