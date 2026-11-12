<script lang="ts">
  import { onMount } from 'svelte';
  import { replaceState } from '$app/navigation';
  import { app, SHEETS } from '$lib/app/state.svelte';
  import { decodeState, encodeState, scenariosFromUrl } from '$lib/app/url';
  import { clock, dayKey, dayWindow, parseTime } from '$lib/app/clock.svelte';
  import Sheet from '$lib/ui/Sheet.svelte';
  import TheDay from '$lib/ui/sheets/TheDay.svelte';
  import Route from '$lib/ui/sheets/Route.svelte';
  import WhatIf from '$lib/ui/sheets/WhatIf.svelte';
  import Economy from '$lib/ui/sheets/Economy.svelte';

  let ready = $state(false);

  onMount(() => {
    app.load(scenariosFromUrl(decodeState(location.search)));
    // A time in the address (?t=06:06) opens the day at that minute.
    const t = parseTime(new URLSearchParams(location.search).get('t'));
    if (t !== null) clock.seek(t);
    // ?sheet=whatif opens that sheet (for screenshots); like ?t it is read once and not written back.
    const sheet = SHEETS.find((x) => x.id === new URLSearchParams(location.search).get('sheet'));
    if (sheet) app.go(sheet.id);
    ready = true;
  });

  // The one animation loop, while playing; every sheet reads the same clock.
  const win = $derived(dayWindow(app.dayB));
  $effect(() => {
    if (clock.playing) return clock.run(() => win);
  });

  function onkey(e: KeyboardEvent) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (app.sheet !== 'day' && app.sheet !== 'route') return;
    const el = e.target instanceof Element ? e.target : null;
    const on = el?.closest('input, select, textarea, [role="slider"], [contenteditable]') ? 'field' : el?.closest('button, a') ? 'button' : 'other';
    const k = dayKey(e.key, on);
    if (k === null) return;
    e.preventDefault();
    if (k === 'toggle') clock.toggle();
    else clock.jump(k, win);
  }

  // Mirror the scenario to the address bar, so Share link and a reload give the same sheet.
  $effect(() => {
    if (!ready) return;
    const q = encodeState(app.url);
    const timer = setTimeout(() => replaceState(q ? `?${q}` : location.pathname, {}), 300);
    return () => clearTimeout(timer);
  });

  const label = $derived(SHEETS.find((s) => s.id === app.sheet)?.label ?? '');
</script>

<svelte:window onkeydown={onkey} />

{#if app.sheet === 'day'}
  <TheDay />
{:else if app.sheet === 'route'}
  <Route />
{:else if app.sheet === 'whatif'}
  <WhatIf />
{:else if app.sheet === 'economy'}
  <Economy />
{:else}
  <!-- Filled in by Task 16. -->
  <Sheet title={label}><div></div></Sheet>
{/if}
