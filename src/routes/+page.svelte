<script lang="ts">
  import { onMount } from 'svelte';
  import { replaceState } from '$app/navigation';
  import TabBar from '@smui/tab-bar';
  import Tab, { Label as TabLabel, Icon as TabIcon } from '@smui/tab';
  import Button, { Label, Icon } from '@smui/button';
  import IconButton from '@smui/icon-button';
  import Snackbar, { Label as SnackLabel } from '@smui/snackbar';
  import SummaryBar from '$lib/components/SummaryBar.svelte';
  import Warnings from '$lib/components/Warnings.svelte';
  import SailingTab from '$lib/tabs/SailingTab.svelte';
  import BatteryTab from '$lib/tabs/BatteryTab.svelte';
  import DayTab from '$lib/tabs/DayTab.svelte';
  import EconomyTab from '$lib/tabs/EconomyTab.svelte';
  import WeightTab from '$lib/tabs/WeightTab.svelte';
  import SourcesTab from '$lib/tabs/SourcesTab.svelte';
  import { sim, TABS, type TabId } from '$lib/sim.svelte';
  import { theme } from '$lib/ui.svelte';
  import { PRESETS } from '$lib/defaults';
  import { decodeParams, encodeParams } from '$lib/urlState';
  import { download, tripsCsv } from '$lib/csv';

  let ready = $state(false);
  let snackbar: Snackbar;
  let snackText = $state('');

  onMount(() => {
    theme.init();
    const q = new URLSearchParams(location.search);
    sim.load(decodeParams(q));
    const tab = q.get('tab');
    if (TABS.some((t) => t.id === tab)) sim.tab = tab as TabId;
    ready = true;
  });

  const query = $derived(encodeParams(sim.p, sim.tab !== 'sailing' ? { tab: sim.tab } : {}));

  // Keep the address bar in sync (debounced) so the URL always reproduces the scenario.
  $effect(() => {
    const q = query;
    if (!ready) return;
    const id = setTimeout(() => replaceState(q ? `?${q}` : location.pathname, {}), 300);
    return () => clearTimeout(id);
  });

  function toast(text: string) {
    snackText = text;
    snackbar.forceOpen();
  }

  async function copyLink() {
    const url = `${location.origin}${location.pathname}${query ? `?${query}` : ''}`;
    try {
      await navigator.clipboard.writeText(url);
      toast('Link copied – it opens this exact scenario.');
    } catch {
      toast('Could not copy automatically – copy the link from the address bar.');
    }
  }

  function reset() {
    sim.reset();
    toast('All knobs reset to their defaults.');
  }

  function exportCsv() {
    download(`kanalen-trips-${sim.p.dayType}.csv`, tripsCsv(sim.day));
  }
</script>

<svelte:head>
  <title>Kanalen e-ferry simulator</title>
</svelte:head>

<header class="top">
  <div class="container head">
    <div class="brand">
      <span class="material-icons logo" aria-hidden="true">directions_boat</span>
      <div>
        <h1>Kanalen e-ferry simulator</h1>
        <p class="sub">Electrifying the Thyborøn–Agger ferry · turn the knobs, see the effect</p>
      </div>
    </div>
    <IconButton
      class="material-icons"
      aria-label={theme.mode === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
      title={theme.mode === 'dark' ? 'Light theme' : 'Dark theme'}
      onclick={() => theme.toggle()}
    >
      {theme.mode === 'dark' ? 'light_mode' : 'dark_mode'}
    </IconButton>
  </div>
  <div class="container toolbar">
    <div class="presets" role="group" aria-label="Scenario presets">
      <span class="tlabel">Presets</span>
      {#each PRESETS as preset (preset.id)}
        {@const active = sim.presetActive(preset)}
        <Button
          variant={active ? 'unelevated' : 'outlined'}
          title={preset.description}
          aria-pressed={active}
          onclick={() => {
            sim.applyPreset(preset);
            toast(`${preset.label}: ${preset.description}`);
          }}
        >
          <Label>{preset.label}</Label>
        </Button>
      {/each}
    </div>
    <div class="actions">
      <Button onclick={copyLink}><Icon class="material-icons">link</Icon><Label>Copy link</Label></Button>
      <Button onclick={reset} aria-label="Reset to defaults">
        <Icon class="material-icons">restart_alt</Icon><Label>Reset<span class="long"> to defaults</span></Label>
      </Button>
      <Button onclick={exportCsv} aria-label="Export CSV">
        <Icon class="material-icons">download</Icon><Label><span class="long">Export </span>CSV</Label>
      </Button>
    </div>
  </div>
</header>

<SummaryBar />

<main class="container">
  <Warnings />

  <nav class="tabs" aria-label="Sections">
    <TabBar
      tabs={TABS}
      key={(t) => t.id}
      bind:active={() => TABS.find((t) => t.id === sim.tab), (t) => t && (sim.tab = t.id)}
    >
      {#snippet tab(t)}
        <Tab tab={t} minWidth>
          <TabIcon class="material-icons">{t.icon}</TabIcon>
          <TabLabel>{t.label}</TabLabel>
        </Tab>
      {/snippet}
    </TabBar>
  </nav>

  {#if ready}
    {#if sim.tab === 'sailing'}
      <SailingTab />
    {:else if sim.tab === 'battery'}
      <BatteryTab />
    {:else if sim.tab === 'day'}
      <DayTab />
    {:else if sim.tab === 'economy'}
      <EconomyTab />
    {:else if sim.tab === 'weight'}
      <WeightTab />
    {:else}
      <SourcesTab />
    {/if}
  {/if}
</main>

<footer class="container foot">
  Prototype by DTU Innovation Pilot Group 15 for Lemvig Kommune – estimates only, not official figures.
</footer>

<Snackbar bind:this={snackbar} timeoutMs={4000}>
  <SnackLabel>{snackText}</SnackLabel>
</Snackbar>

<style>
  .top {
    background: var(--surface);
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding-top: 14px;
    padding-bottom: 6px;
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
  }
  .logo {
    font-size: 32px;
    color: var(--primary);
  }
  h1 {
    font-size: 1.35rem;
    font-weight: 500;
  }
  .sub {
    color: var(--ink-2);
    font-size: 0.85rem;
  }
  .toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 16px;
    padding-bottom: 10px;
  }
  .presets,
  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }
  .tlabel {
    font-size: 0.8rem;
    color: var(--muted);
    margin-right: 2px;
  }
  .tabs {
    margin-top: 12px;
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: 12px;
    overflow: hidden;
  }
  .tabs :global(.mdc-tab) {
    text-transform: none;
    letter-spacing: 0.01em;
    font-size: 0.92rem;
    padding: 0 16px;
  }
  .foot {
    padding-top: 8px;
    padding-bottom: 32px;
    color: var(--muted);
    font-size: 0.82rem;
    text-align: center;
  }
  @media (max-width: 600px) {
    h1 {
      font-size: 1.1rem;
    }
    .sub {
      display: none;
    }
    .logo {
      font-size: 26px;
    }
    .presets {
      flex-wrap: nowrap;
      overflow-x: auto;
      width: 100%;
      padding-bottom: 2px;
    }
    .presets :global(.mdc-button) {
      flex: none;
    }
    .tlabel {
      display: none;
    }
    .actions {
      flex-wrap: nowrap;
      gap: 0;
    }
    .actions :global(.mdc-button) {
      padding: 0 6px;
      min-width: 0;
    }
    .long {
      display: none;
    }
  }
</style>
