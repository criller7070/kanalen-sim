<!-- Material-style banner listing the current errors and warnings (info notes appear inside their tab). -->
<script lang="ts">
  import Button, { Label } from '@smui/button';
  import { sim, TABS } from '$lib/sim.svelte';

  let expanded = $state(false);
  const list = $derived(sim.warnings.filter((w) => w.level !== 'info'));
  const shown = $derived(expanded ? list : list.slice(0, 2));
  const tabLabel = (id: string) => TABS.find((t) => t.id === id)?.label ?? id;
</script>

{#if list.length}
  <div class="banner" role="status" aria-live="polite">
    <ul>
      {#each shown as w (w.id)}
        <li class={w.level}>
          <span class="material-icons" aria-hidden="true">{w.level === 'error' ? 'error' : 'warning'}</span>
          <span class="text">{w.text}</span>
          {#if sim.tab !== w.topic}
            <button type="button" class="link" onclick={() => (sim.tab = w.topic)}>{tabLabel(w.topic)}</button>
          {/if}
        </li>
      {/each}
    </ul>
    {#if list.length > 2}
      <div class="actions">
        <Button onclick={() => (expanded = !expanded)}>
          <Label>{expanded ? 'Show fewer' : `Show all ${list.length} warnings`}</Label>
        </Button>
      </div>
    {/if}
  </div>
{/if}

<style>
  .banner {
    margin-top: 12px;
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: 12px;
    padding: 6px 8px;
    box-shadow: var(--shadow);
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  li {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    padding: 8px;
    border-radius: 8px;
    font-size: 0.9rem;
  }
  li + li {
    margin-top: 4px;
  }
  li.error {
    background: var(--err-bg);
  }
  li.warning {
    background: var(--warn-bg);
  }
  li .material-icons {
    font-size: 20px;
    flex: none;
  }
  li.error .material-icons {
    color: var(--err);
  }
  li.warning .material-icons {
    color: var(--warn);
  }
  .text {
    flex: 1;
    min-width: 0;
  }
  .link {
    flex: none;
    border: none;
    background: none;
    color: var(--primary);
    font: inherit;
    font-size: 0.85rem;
    font-weight: 500;
    cursor: pointer;
    padding: 0 4px;
    text-decoration: underline;
  }
  .actions {
    display: flex;
    justify-content: flex-end;
  }
</style>
