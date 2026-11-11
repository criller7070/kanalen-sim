<script lang="ts">
  import Tooltip, { Wrapper, Content } from '@smui/tooltip';

  let { text, label = 'More information' }: { text: string; label?: string } = $props();
</script>

<Wrapper rich>
  <button type="button" class="info-btn" aria-label={label}>
    <span class="material-icons" aria-hidden="true">info_outline</span>
  </button>
  <Tooltip persistent>
    <Content>{text}</Content>
  </Tooltip>
</Wrapper>

<style>
  .info-btn {
    display: inline-grid;
    place-items: center;
    width: 28px;
    height: 28px;
    margin: -4px 0;
    padding: 0;
    border: none;
    border-radius: 50%;
    background: transparent;
    color: var(--muted);
    cursor: pointer;
  }
  .info-btn:hover,
  .info-btn:focus-visible {
    background: var(--surface-2);
    color: var(--primary);
  }
  .info-btn .material-icons {
    font-size: 18px;
  }
</style>
