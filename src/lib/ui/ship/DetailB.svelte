<script lang="ts">
  /**
   * Detail B: the two existing battery rooms enlarged, with the modules in stacks of 16. A `<g>` drawn inside the
   * ship profile's SVG, so it shares its scale. The rooms keep their size; a fourth stack packs the stacks closer.
   * Modules added with the battery control are placed stack by stack (200 ms a stack, spec §6.4); removed ones fade.
   */
  import { fade, fly } from 'svelte/transition';
  import { num, windowMarks } from '$lib/app/format';
  import { BATTERY_ROOMS, type Params } from '$lib/model/defaults';
  import { filled, roomStacks } from './geometry';

  let { modules, soc_pct, kWh, limits }: { modules: number; soc_pct: number; kWh: number; limits: Pick<Params, 'socMin_pct' | 'socMax_pct'> } = $props();

  const ROOM_W = 94;
  const GAP = 10;
  const TOP = 54;
  const PITCH_Y = 7.2;
  const PER = BATTERY_ROOMS.modulesPerStack;
  const BOTTOM = TOP + 128;
  const level = (pct: number) => BOTTOM - PER * PITCH_Y * (pct / 100);

  const rooms = $derived(roomStacks(modules));
  /** Instant changes under reduced motion. */
  const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const STACK_MS = 200;
  const NAMES = ['Thyborøn end', 'Agger end'];

  /** Stack cells across a room: three stacks sit wide apart, four closer. */
  function cells(n: number) {
    const pitch = (ROOM_W - 10) / Math.max(3, n);
    const w = pitch * 0.58;
    return Array.from({ length: n }, (_, i) => ({ x: 5 + pitch * i + (pitch - w) / 2, w }));
  }
</script>

<g class="detail-b">
  <text x="0" y="0" class="lbl label">Detail B · battery rooms</text>
  <text x="0" y="30" class="val">{num(soc_pct)} %<tspan class="note" dx="5">charged · {num(kWh)} kWh</tspan></text>

  {#each rooms as stacks, r (r)}
    {@const x0 = r * (ROOM_W + GAP)}
    {@const cs = cells(stacks.length)}
    <g transform="translate({x0},0)">
      <rect class="room" x="0" y={TOP} width={ROOM_W} height={BOTTOM - TOP + 6} />
      {#each stacks as count, s (s)}
        {@const c = cs[s]}
        {@const on = filled(Array(count), soc_pct)}
        <g class="stack">
          {#each Array(count) as _, i (i)}
            <rect
              class="module"
              class:on={i < on}
              x={c.x}
              y={BOTTOM - (i + 1) * PITCH_Y}
              width={c.w}
              height="5.6"
              in:fly|global={{ y: -10, duration: still ? 0 : STACK_MS, delay: still ? 0 : s * STACK_MS + (i / PER) * STACK_MS * 0.5 }}
              out:fade|global={{ duration: still ? 0 : 150 }}
            />
          {/each}
          <rect class="frame" x={c.x - 2} y={BOTTOM - PER * PITCH_Y - 3} width={c.w + 4} height={PER * PITCH_Y + 5} />
        </g>
      {/each}
      <text x={ROOM_W / 2} y={BOTTOM + 22} text-anchor="middle" class="lbl room-name">{NAMES[r]}</text>
    </g>
  {/each}

  {#each windowMarks(limits) as h (h.kind)}
    <line class="hl {h.kind}" x1="-4" x2={2 * ROOM_W + GAP + 4} y1={level(h.pct)} y2={level(h.pct)} />
    <text class="hl-text {h.kind}" x="-8" y={level(h.pct) + 3.5} text-anchor="end">{h.pct} %</text>
  {/each}
</g>

<style>
  .label {
    font-size: 13px;
    fill: var(--ink-2);
  }

  .val {
    font: 600 31px var(--text);
    fill: var(--ink);
  }

  .note {
    font: 500 14px var(--text);
    fill: var(--ink-2);
  }

  .room {
    fill: #fff;
    stroke: var(--ink);
    stroke-width: 1.4;
  }

  .module {
    fill: #fff;
    stroke: var(--hair);
    stroke-width: 0.8;
  }

  .module.on {
    fill: var(--charge);
    stroke: var(--charge);
  }

  .frame {
    fill: none;
    stroke: var(--ink);
    stroke-width: 1;
  }

  .room-name {
    font-size: 10px;
    fill: var(--ink-2);
  }

  .hl {
    stroke: var(--ink-2);
    stroke-width: 0.8;
    stroke-dasharray: 3 3;
  }

  .hl.min {
    stroke: var(--red);
  }

  .hl-text {
    font: 500 10px var(--text);
    fill: var(--ink-2);
  }

  .hl-text.min {
    fill: var(--red);
  }
</style>
