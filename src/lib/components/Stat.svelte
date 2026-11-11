<!-- A stat tile: label, value, optional sub-line and status tone. -->
<script lang="ts">
  let {
    label,
    value,
    sub,
    tone
  }: { label: string; value: string; sub?: string; tone?: 'ok' | 'warn' | 'err' } = $props();
</script>

<div class="stat" class:ok={tone === 'ok'} class:warn={tone === 'warn'} class:err={tone === 'err'}>
  <div class="label">{label}</div>
  <div class="value">
    {#if tone}<span class="material-icons" aria-hidden="true">{tone === 'ok' ? 'check_circle' : tone === 'warn' ? 'warning' : 'error'}</span>{/if}{value}
  </div>
  {#if sub}<div class="sub">{sub}</div>{/if}
</div>

<style>
  .stat {
    background: var(--surface-2);
    border-radius: 10px;
    padding: 10px 12px;
    min-width: 0;
  }
  .label {
    font-size: 0.8rem;
    color: var(--ink-2);
  }
  .value {
    font-size: 1.35rem;
    font-weight: 500;
    display: flex;
    align-items: center;
    gap: 4px;
    overflow-wrap: anywhere;
  }
  .value .material-icons {
    font-size: 18px;
  }
  .ok .value .material-icons {
    color: var(--ok);
  }
  .warn .value .material-icons {
    color: var(--warn);
  }
  .err .value .material-icons {
    color: var(--err);
  }
  .sub {
    font-size: 0.78rem;
    color: var(--muted);
  }
</style>
