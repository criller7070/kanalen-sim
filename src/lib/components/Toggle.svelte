<!-- An SMUI switch bound to a boolean knob, with label and optional info tooltip. -->
<script lang="ts">
  import Switch from '@smui/switch';
  import FormField from '@smui/form-field';
  import { sim } from '$lib/sim.svelte';
  import type { BooleanKey } from '$lib/knobs';
  import InfoTip from './InfoTip.svelte';

  let { k, text, info }: { k: BooleanKey; text: string; info?: string } = $props();
</script>

<div class="toggle">
  <FormField>
    <Switch bind:checked={sim.p[k]} />
    {#snippet label()}{text}{/snippet}
  </FormField>
  {#if info}<InfoTip text={info} label={`About ${text}`} />{/if}
</div>

<style>
  .toggle {
    display: flex;
    align-items: center;
    gap: 4px;
    min-height: 44px;
  }
</style>
