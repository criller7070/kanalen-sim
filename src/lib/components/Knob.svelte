<!--
  One numeric knob: label, info tooltip, optional assumption chip, slider + number field side by side.
  Reads and writes `sim.p[k]`; slider range and source text come from `knobs.ts`.
-->
<script lang="ts">
  import Slider from '@smui/slider';
  import Textfield from '@smui/textfield';
  import { sim } from '$lib/sim.svelte';
  import { KNOBS, type NumericKey } from '$lib/knobs';
  import InfoTip from './InfoTip.svelte';
  import AssumptionChip from './AssumptionChip.svelte';

  let {
    k,
    label,
    min,
    max,
    step,
    info,
    disabled = false
  }: { k: NumericKey; label?: string; min?: number; max?: number; step?: number; info?: string; disabled?: boolean } =
    $props();

  const meta = $derived(KNOBS[k]);
  const lo = $derived(min ?? meta.min);
  const hi = $derived(max ?? meta.max);
  const st = $derived(step ?? meta.step);
  const value = $derived(sim.p[k]);

  const decimals = (x: number) => (String(x).split('.')[1] ?? '').length;
  // The MDC slider rejects values outside [min, max] or off its step, so it gets a clamped, snapped copy.
  const sliderValue = $derived.by(() => {
    const clamped = Math.min(hi, Math.max(lo, value));
    return Number((lo + Math.round((clamped - lo) / st) * st).toFixed(decimals(st)));
  });

  let focused = $state(false);
  let text = $state('');
  const display = (v: number) => String(Number(v.toPrecision(10)));

  function set(v: number) {
    const hardMin = meta.hardMin ?? (meta.min >= 0 ? 0 : -Infinity);
    const hardMax = meta.hardMax ?? Infinity;
    sim.p[k] = Math.min(hardMax, Math.max(hardMin, v));
  }

  function typed(raw: string) {
    text = raw;
    const n = Number(raw.replace(',', '.'));
    if (raw.trim() !== '' && Number.isFinite(n)) set(n);
  }

  const id = $derived(`knob-${k}`);
</script>

<div class="knob" class:disabled>
  <div class="head">
    <label for={id}>{label ?? meta.label}</label>
    <InfoTip text={info ?? meta.info} label={`About ${label ?? meta.label}`} />
    {#if meta.assumption}<AssumptionChip />{/if}
  </div>
  <div class="row">
    <div class="slider">
      <Slider
        value={sliderValue}
        min={lo}
        max={hi}
        step={st}
        {disabled}
        input$aria-label={label ?? meta.label}
        onSMUISliderInput={(e: CustomEvent<{ value: number }>) => set(e.detail.value)}
      />
    </div>
    <Textfield
      class="field"
      variant="outlined"
      noLabel
      type="text"
      {disabled}
      value={focused ? text : display(value)}
      suffix={meta.unit}
      input$id={id}
      input$inputmode="decimal"
      input$autocomplete="off"
      input$onfocus={() => {
        focused = true;
        text = display(value);
      }}
      input$onblur={() => (focused = false)}
      input$oninput={(e: Event) => typed((e.currentTarget as HTMLInputElement).value)}
    />
  </div>
</div>

<style>
  .knob {
    padding: 6px 0;
    min-width: 0;
  }
  .knob.disabled {
    opacity: 0.5;
  }
  .head {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 2px 6px;
    min-height: 28px;
  }
  label {
    font-size: 0.9rem;
    font-weight: 500;
    color: var(--ink);
  }
  .row {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .slider {
    flex: 1;
    min-width: 0;
  }
  .slider :global(.mdc-slider) {
    margin: 0 8px;
  }
  .row :global(.field) {
    flex: 0 0 124px;
    width: 124px;
  }
  .row :global(.field .mdc-text-field__affix--suffix) {
    font-size: 0.8rem;
    color: var(--muted);
    padding-left: 4px;
  }
</style>
