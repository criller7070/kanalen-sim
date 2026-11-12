<script lang="ts">
  import { onMount } from 'svelte';
  import { replaceState } from '$app/navigation';
  import { app, SHEETS } from '$lib/app/state.svelte';
  import { decodeState, encodeState, scenariosFromUrl } from '$lib/app/url';
  import Sheet from '$lib/ui/Sheet.svelte';
  import TheDay from '$lib/ui/sheets/TheDay.svelte';

  let ready = $state(false);

  onMount(() => {
    app.load(scenariosFromUrl(decodeState(location.search)));
    ready = true;
  });

  // Mirror the scenario to the address bar, so Share link and a reload give the same sheet.
  $effect(() => {
    if (!ready) return;
    const q = encodeState(app.url);
    const timer = setTimeout(() => replaceState(q ? `?${q}` : location.pathname, {}), 300);
    return () => clearTimeout(timer);
  });

  const label = $derived(SHEETS.find((s) => s.id === app.sheet)?.label ?? '');
</script>

{#if app.sheet === 'day'}
  <TheDay />
{:else}
  <!-- Filled in by Tasks 13–16. -->
  <Sheet title={label}><div></div></Sheet>
{/if}
