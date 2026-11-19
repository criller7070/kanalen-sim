<script lang="ts">
  /**
   * Kanalen's side profile at Thyborøn, after the reference render (`reference-ga.html`, function `ga`): quay,
   * 10 kV feed and transformer, the ZPP800 tower and arm, the hull with its two battery rooms (frames 22–24.5 and
   * 47.5–50), cars, ramps, wheelhouse and thrusters. Three callouts (charging, battery rooms and weight, draught)
   * and Detail B read the live model; the scene (arm, flows, cars, propellers) comes from `scene.ts`.
   * Sailing: the Thyborøn quay recedes with the ferry's position on the route and the wave marks drift past,
   * both read from `live.position`, so the picture moves only as the model does.
   */
  import { num } from '$lib/app/format';
  import { charging } from '$lib/model/charging';
  import type { LiveState } from '$lib/model/day';
  import type { Params } from '$lib/model/defaults';
  import type { Warning } from '$lib/model/verdict';
  import type { Weight } from '$lib/model/weight';
  import DetailB from './DetailB.svelte';
  import { ARM_PIVOT, armTip, barShare, CABLE_SOCKET, cableEnd, cablePath, DECK, frameX as fx, UNITS_PER_METRE, WATERLINE_Y, waterlineShift } from './geometry';
  import type { Scene } from './scene';

  interface Props {
    live: LiveState;
    p: Params;
    w: Weight;
    scene: Scene;
    charge_kW: number;
    stopMinutes: { now: number; rush: number | null };
    /** `battery-low`, `rush-charging`, `weight` and `draught` are drawn here; the others sit under the verdict. */
    warnings?: Warning[];
    /** Compare's halves: the ship alone, without the callouts and Detail B, cropped to fit half the height. */
    compact?: boolean;
    /** The quay has the ZPP800 tower. Today's ferry has none: a manual shore cable, used overnight (`p.daytimeCharging`). */
    hasTower?: boolean;
  }

  let { live, p, w, scene, charge_kW, stopMinutes, warnings = [], compact = false, hasTower = true }: Props = $props();

  const id = $props.id();
  const hatch = `${id}-hatch`;
  const hatchG = `${id}-hatchG`;
  const dot = `${id}-dot`;

  const ROOMS = [
    [22, 24.5],
    [47.5, 50]
  ] as const;
  const FRAMES = [0, 9, 18, 22, 24.5, 47.5, 50, 54, 63, 72];
  /** Callout columns. */
  const CX = 124;
  const BX = fx(48.8) + 10;
  const BAR_W = 220;

  const tip = $derived(armTip(scene.arm));
  /** Units the quay slides out to the left per unit of route position: gone about a sixth of the way across. */
  const QUAY_RECEDE = 1600;
  const quayShift = $derived(-Math.min(1, live.position) * QUAY_RECEDE);
  /** Wave marks drift past as the ferry moves (one 80-unit repeat every 1/30 of the route). */
  const waveShift = $derived(-((live.position * 2400) % 80));
  const waveFrom = $derived(Math.max(-150, 78 + quayShift));
  const awayFromThyboron = $derived(live.position > 0 || live.quay === 'agger');
  const motion = $derived(
    `--flow-w:${(1.75 + 2.25 * scene.flowStrength).toFixed(2)};--flow-dur:${(1.6 - scene.flowStrength).toFixed(2)}s;--prop-dur:${(0.6 / (0.2 + scene.propeller)).toFixed(2)}s`
  );
  const sink = $derived(waterlineShift(w.extraDraught_cm, UNITS_PER_METRE));
  /** The 2.40 m limit on the magnified scale: (limit − today's draught) at the same ×10. */
  const limitRise = $derived(waterlineShift((p.maxDraught_m - p.draught_m) * 100, UNITS_PER_METRE));

  const c = $derived(charging(p));
  const chargeNote = $derived(c.cLimited ? `limited by the battery's ${num(p.maxC, 1)} C` : "the charger's full power");
  const minutesLine = $derived(
    [stopMinutes.now > 0 ? `${num(stopMinutes.now)} min at this stop` : null, stopMinutes.rush !== null ? `${num(stopMinutes.rush)} min in rush hours` : null]
      .filter(Boolean)
      .join(' · ')
  );

  const has = (id: Warning['id']) => warnings.some((x) => x.id === id);
  const overWeight = $derived(has('weight'));
  const overDraught = $derived(has('draught'));
  const chargerNotes = $derived(warnings.filter((x) => x.id === 'battery-low' || x.id === 'rush-charging'));

  const flowCharge = $derived(
    `M-90 142 L-90 154 L30 154 L30 ${ARM_PIVOT.y + 4} L${tip.x - 4} ${tip.y - 2} L${tip.x} ${tip.y + 26} L${tip.x} 172 L${fx(22) + 12} 172`
  );
  /** Today's cable, plugged in: grid box → quay → the ship's socket → the battery room. */
  const flowCable = `M-68 130 Q10 152 ${CABLE_SOCKET.x} ${CABLE_SOCKET.y} L${CABLE_SOCKET.x} 172 L${fx(22) + 12} 172`;
  const flowBetweenRooms = `M${fx(24.5)} 172 L${fx(47.5) + 12} 172`;
  const flowBattery = [`M${fx(22)} 178 L150 178 L150 204`, `M${fx(50)} 178 L850 178 L850 204`];
  const flowDiesel = [`M${fx(14) + 4.5} 94 L${fx(14) + 4.5} 184 L156 184 L156 204`, `M${fx(58) + 4.5} 94 L${fx(58) + 4.5} 184 L844 184 L844 204`];

  const DECK_CARS: [number, boolean][] = [
    [150, false],
    [300, false],
    [395, false],
    [590, true],
    [690, true],
    [800, true]
  ];
  const CAR = 'M0 0 L0 -13 Q1 -17 9 -18 L20 -18 L30 -27 L54 -27 L64 -18 L74 -16 Q80 -14 80 -9 L80 0 Z';
</script>

{#snippet car(x: number, flip: boolean, quay = false)}
  <g class="car" class:quay transform="translate({x},142){flip ? ' scale(-1,1) translate(-80,0)' : ''}">
    <path d={CAR} />
    <path class="glass" d="M33 -24 L52 -24 L59 -18 L26 -18 Z" />
    <circle cx="17" cy="0" r="6" />
    <circle cx="63" cy="0" r="6" />
  </g>
{/snippet}

<svg class="profile" class:compact viewBox={compact ? '-150 -66 1210 318' : '-150 -96 1360 348'} preserveAspectRatio="xMidYMax meet" role="img" aria-labelledby="{id}-title" style={motion}>
  <title id="{id}-title">
    Side profile of Kanalen{live.quay === 'thyboron' ? ' at Thyborøn' : live.quay === 'agger' ? ' at Agger' : ', sailing'}: {scene.flow === 'charge'
      ? `charging at ${num(live.shore_kW)} kW`
      : scene.flow === 'diesel'
        ? 'running on the diesel generators'
        : scene.flow === 'battery'
          ? 'sailing on battery'
          : 'not charging'}, battery {num(live.soc_pct)} % charged, draught {num(w.newDraught_m, 3)} m.
  </title>
  <defs>
    <pattern id={hatch} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <line x1="0" y1="0" x2="0" y2="6" stroke="var(--hair)" stroke-width="1" />
    </pattern>
    <pattern id={hatchG} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <line x1="0" y1="0" x2="0" y2="5" stroke="var(--charge)" stroke-width="1.6" />
    </pattern>
    <marker id={dot} viewBox="0 0 6 6" refX="3" refY="3" markerWidth="6" markerHeight="6">
      <circle cx="3" cy="3" r="2.2" fill="var(--ink)" />
    </marker>
    <!-- Waves only in open water: right of the quay (wherever it has receded to), left of the draught callout. -->
    <clipPath id="{id}-waves"><rect x={waveFrom} y={WATERLINE_Y + 2} width={930 - waveFrom} height="88" /></clipPath>
  </defs>

  <!-- Water, with wave marks that drift past while sailing -->
  <rect x="-150" y={WATERLINE_Y} width="1360" height="90" fill="var(--sea-tint)" />
  <line x1="-150" y1={WATERLINE_Y} x2="1210" y2={WATERLINE_Y} class="sea" />
  <g clip-path="url(#{id}-waves)">
    <g class="waves" transform="translate({waveShift},0)">
      {#each Array(15) as _, i (i)}
        <path d="M{-150 + i * 80} 236 h18 M{-110 + i * 80} 249 h12" />
      {/each}
    </g>
  </g>

  <!-- Thyborøn: quay, 10 kV feed, transformer, tower and arm; it recedes while the ferry is away -->
  <g transform="translate({quayShift},0)">
  <rect x="-150" y="142" width="226" height="114" fill="url(#{hatch})" class="ink-14" />
  <rect x="-150" y="142" width="226" height="6" fill="var(--ink)" />
  <line x1="-150" y1="104" x2="-112" y2="104" class="ink-14" />
  <rect x="-112" y="96" width="44" height="46" fill="#fff" class="ink-14" />
  <circle cx="-96" cy="119" r="8" class="ink-12 open" />
  <circle cx="-84" cy="119" r="8" class="ink-12 open" />
  <text x="-148" y="90" class="lbl small">10 kV grid</text>

  {#if hasTower}
    <!-- ZPP800 tower and arm -->
    <rect x="22" y="-52" width="16" height="194" fill="#fff" class="ink-16" />
    <rect x="16" y="-60" width="28" height="10" fill="var(--ink)" />
    <path class="arm" d="M{ARM_PIVOT.x} {ARM_PIVOT.y} L{tip.x} {tip.y}" stroke="var(--ink)" stroke-width="7" />
    <path class="arm" d="M{ARM_PIVOT.x} {ARM_PIVOT.y} L{tip.x} {tip.y}" stroke="#fff" stroke-width="3.6" />
    <path d="M{tip.x} {tip.y} L{tip.x} {tip.y + 18}" stroke="var(--ink)" stroke-width="2.4" />
    <rect x={tip.x - 8} y={tip.y + 16} width="16" height="12" fill="var(--ink)" />
  {:else}
    <!-- No tower: a plain shore cable from the grid box, laid on the quay; the free end plugs into the ship's socket -->
    <text x="-60" y="90" class="lbl small">Shore cable · {num(p.charger_kW)} kW · overnight only</text>
    <path d={cablePath(scene.plug)} class="cable" />
    <rect x={cableEnd(scene.plug).x - 3} y={cableEnd(scene.plug).y - 4} width="6" height="8" fill="var(--ink)" />
  {/if}

  <!-- A car on the quay: driving off (arrow ashore) or waiting to drive on (arrow to the ship) -->
  {#if scene.cars === 'off'}
    {@render car(-60, true, true)}
    <path class="arrow" d="M-64 128 l-26 0 m6 -5 l-6 5 l6 5" />
  {:else if scene.cars === 'on'}
    {@render car(-60, false, true)}
    <path class="arrow" d="M-46 104 l26 0 m-6 -5 l6 5 l-6 5" />
  {/if}
  </g>

  <!-- Away from Thyborøn: where the ferry is on the 1.6 nm crossing -->
  {#if awayFromThyboron}
    {@const rx = -130 + 170 * Math.min(1, live.position)}
    <g class="route" style:opacity={Math.min(1, live.position * 5)}>
      <text x="-130" y="226" class="lbl small">Thyborøn</text>
      <text x="40" y="226" class="lbl small" text-anchor="end">Agger</text>
      <line x1="-130" y1="236" x2="40" y2="236" class="route-line" />
      <circle cx="-130" cy="236" r="2.5" class="route-end" />
      <circle cx="40" cy="236" r="2.5" class="route-end" />
      <path d="M{rx - 7} 232 h14 l-3 7 h-8 z" class="route-ship" />
    </g>
  {/if}

  <!-- The ship; it sits lower by the extra draught, ×10 so it shows -->
  <g transform="translate(0,{sink})">
    <path d="M60 142 L80 142 L92 166 Q102 194 142 206 L858 206 Q898 194 908 166 L920 142 L80 142" fill="#fff" stroke="var(--ink)" stroke-width="2" />
    <line x1="92" y1="196" x2="908" y2="196" class="hair" stroke-dasharray="6 4" />
    {#each FRAMES as f (f)}
      <line x1={fx(f)} y1="146" x2={fx(f)} y2={f === 0 || f === 72 ? 190 : 204} class="hair" stroke-dasharray="4 3" />
    {/each}
    {#each ROOMS as [a, b] (a)}
      <rect x={fx(a)} y="148" width={fx(b) - fx(a)} height="47" fill="url(#{hatchG})" stroke="var(--charge)" stroke-width="1.6" />
    {/each}

    <!-- Azimuth thrusters, one at each end; the propellers turn with the propulsion power -->
    {#each [150, 850] as x, i (x)}
      <path d="M{x} 206 L{x} 218" stroke="var(--ink)" stroke-width="5" />
      <ellipse cx={x} cy="222" rx="16" ry="6" fill="#fff" class="ink-16" />
      <line class="prop" class:spin={scene.propeller > 0} x1={i ? x + 19 : x - 19} y1="211" x2={i ? x + 19 : x - 19} y2="233" />
    {/each}

    {#if !hasTower}
      <rect x={CABLE_SOCKET.x - 1} y={CABLE_SOCKET.y - 6} width="14" height="12" fill="#fff" class="ink-14" />
    {/if}

    <!-- Ramps: down on the quay the ferry lies at, up otherwise -->
    <path d={live.quay === 'thyboron' ? 'M80 142 L46 146' : 'M80 142 L56 102'} stroke="var(--ink)" stroke-width="4" />
    <path d={live.quay === 'agger' ? 'M920 142 L954 146' : 'M920 142 L944 102'} stroke="var(--ink)" stroke-width="4" />

    <!-- Side casing (beyond), wheelhouse, mast, exhaust uptakes of the backup generators -->
    <rect x="236" y="94" width="528" height="48" class="ink-14 open" stroke-dasharray="7 4" />
    {#each Array(14) as _, i (i)}
      <rect x={300 + i * 30} y="102" width="20" height="10" class="hair open" />
    {/each}
    <path d="M446 94 L446 58 L554 58 L554 94" fill="#fff" stroke="var(--ink)" stroke-width="1.8" />
    <rect x="452" y="64" width="96" height="12" fill="var(--sea-tint)" class="ink-12" />
    <line x1="438" y1="58" x2="562" y2="58" stroke="var(--ink)" stroke-width="2.4" />
    <line x1="500" y1="58" x2="500" y2="18" stroke="var(--ink)" stroke-width="1.6" />
    <line x1="488" y1="30" x2="512" y2="30" class="ink-14" />
    {#each [fx(14), fx(58)] as x (x)}
      <rect {x} y="76" width="9" height="18" fill="#fff" class="ink-12" />
      {#if scene.exhaust}
        <g class="exhaust">
          <circle cx={x + 4.5} cy="66" r="4" />
          <circle cx={x + 8} cy="56" r="5.5" />
          <circle cx={x + 13} cy="44" r="7" />
        </g>
      {/if}
    {/each}

    <!-- Cars on the car deck -->
    {#if scene.cars !== 'ashore'}
      {#each DECK_CARS as [x, flip] (x)}
        {@render car(x, flip)}
      {/each}
    {/if}
    <line x1={DECK.from} y1={DECK.y} x2={DECK.to} y2={DECK.y} stroke="var(--ink)" stroke-width="2" />
  </g>

  <!-- Power flows: green from the grid into the battery rooms; to the thrusters on battery or diesel -->
  {#if scene.flow === 'charge'}
    <path class="flow charge" d={scene.via === 'cable' ? flowCable : flowCharge} />
    <path class="flow charge" d={flowBetweenRooms} />
  {:else if scene.flow === 'battery'}
    {#each flowBattery as d (d)}<path class="flow charge" {d} />{/each}
  {:else if scene.flow === 'diesel'}
    {#each flowDiesel as d (d)}<path class="flow diesel" {d} />{/each}
  {/if}

  <!-- Waterline mark, with the 2.40 m limit on the same ×10 scale -->
  <g class="draught-scale" class:over={overDraught}>
    <line x1="966" y1={WATERLINE_Y - limitRise} x2="966" y2={WATERLINE_Y} class="hair" />
    <line class="limit" x1="958" y1={WATERLINE_Y - limitRise} x2="974" y2={WATERLINE_Y - limitRise} />
    <text class="note small limit-text" x="980" y={WATERLINE_Y - limitRise + 3.5}>{num(p.maxDraught_m, 2)}</text>
    <path d="M966 {WATERLINE_Y + sink} l-7 -11 l14 0 z" class="wl" />
    <text x="980" y={WATERLINE_Y - 6} class="lbl small wl-text">WL {num(w.newDraught_m, 3)}</text>
  </g>

  {#if !compact}
  <!-- CALLOUT: charging, beside the arm -->
  <g class="callout">
    <text x={CX} y="-74" class="lbl head">{hasTower ? 'Charging at Thyborøn · Zinus ZPP800' : 'Shore cable at Thyborøn · overnight only'}</text>
    <text x={CX} y="-44" class="val">{Math.round(charge_kW)} kW<tspan class="note" dx="8">{chargeNote}</tspan></text>
    <text x={CX} y="-24" class="note">{minutesLine}</text>
    {#each chargerNotes as n, i (n.id)}
      <g class="warn amber" transform="translate({CX + 26},{-4 + i * 17})">
        <path d="M0 -10 L6 0 L-6 0 Z" />
        <text x="11" y="0">{n.text}</text>
      </g>
    {/each}
  </g>

  <!-- CALLOUT: battery rooms and the 6 t limit -->
  <g class="callout" class:over={overWeight}>
    <line x1={fx(48.8)} y1={160 + sink} x2={fx(48.8)} y2="12" stroke="var(--ink)" stroke-width="1" marker-start="url(#{dot})" />
    <text x={BX} y="-74" class="lbl head">Battery rooms · the two existing ones<tspan class="ref" dx="3" dy="-6">3</tspan></text>
    <text x={BX} y="-44" class="val">{num(p.batteryCapacity_kWh)} kWh<tspan class="note" dx="8">{p.batteryModules} Corvus modules</tspan></text>
    <text x={BX} y="-24" class="note weight-text">
      {overWeight ? 'Over the limit: ' : 'Added weight '}{num(w.added_t, 1)} t of the {num(p.maxAddedWeight_t, 1)} t allowed<tspan class="ref" dx="3" dy="-6">2</tspan>
    </text>
    <rect x={BX} y="-14" width={BAR_W} height="6" fill="var(--sea-tint)" />
    <rect class="bar" x={BX} y="-14" width={BAR_W * barShare(w.added_t, p.maxAddedWeight_t)} height="6" />
  </g>

  <!-- DETAIL B: the battery rooms enlarged -->
  <g transform="translate(1010,-74)">
    <DetailB modules={p.batteryModules} soc_pct={live.soc_pct} kWh={live.soc_kWh} limits={p} />
  </g>

  <!-- CALLOUT: draught, in the water -->
  <g class="callout draught" class:over={overDraught} transform="translate(898,190)">
    <text x="40" y="6" class="lbl head">Draught</text>
    <text x="40" y="36" class="val">{num(w.newDraught_m, 3)} m<tspan class="note" dx="6">+{num(w.extraDraught_cm, 1)} cm · limit {num(p.maxDraught_m, 2)} m</tspan></text>
    <text x="40" y="55" class="note small">Waterline and limit drawn ×10 to show the change</text>
  </g>
  {/if}
</svg>

<style>
  .profile {
    position: absolute;
    inset: 0 1.125rem;
    width: calc(100% - 2.25rem);
    height: 100%;
    display: block;
    overflow: hidden;
  }

  /* The box takes the viewBox's shape, so the receding quay is clipped at the drawing's edge. */
  .profile.compact {
    inset: 0;
    margin: auto;
    width: auto;
    max-width: calc(100% - 2.25rem);
    aspect-ratio: 1210 / 318;
  }

  .sea {
    stroke: var(--sea);
    stroke-width: 1.6;
  }

  .hair {
    stroke: var(--hair);
    stroke-width: 1;
  }

  .open {
    fill: none;
  }

  .ink-12 {
    stroke: var(--ink);
    stroke-width: 1.2;
  }

  .ink-14 {
    stroke: var(--ink);
    stroke-width: 1.4;
  }

  .ink-16 {
    stroke: var(--ink);
    stroke-width: 1.6;
  }

  .arm {
    fill: none;
    stroke-linecap: square;
  }

  .cable {
    fill: none;
    stroke: var(--ink);
    stroke-width: 2.6;
    stroke-linecap: round;
  }

  .car path:first-child,
  .car circle {
    fill: #fff;
    stroke: var(--ink);
    stroke-width: 1.4;
  }

  .car .glass {
    fill: none;
    stroke: var(--ink);
    stroke-width: 1;
  }

  .car.quay path:first-child,
  .car.quay circle,
  .car.quay .glass {
    stroke: var(--ink-2);
  }

  .arrow {
    fill: none;
    stroke: var(--ink-2);
    stroke-width: 1.3;
  }

  .exhaust circle {
    fill: var(--paper-2);
    stroke: var(--hair);
    stroke-width: 1;
  }

  .flow {
    fill: none;
    stroke-width: var(--flow-w, 3);
    stroke-dasharray: 7 7;
    animation: flow var(--flow-dur, 1.1s) linear infinite;
  }

  .flow.charge {
    stroke: var(--charge);
  }

  .flow.diesel {
    stroke: var(--amber);
  }

  @keyframes flow {
    to {
      stroke-dashoffset: -14;
    }
  }

  .waves path {
    fill: none;
    stroke: var(--sea);
    stroke-width: 1;
    opacity: 0.35;
  }

  .prop {
    stroke: var(--ink);
    stroke-width: 3;
    stroke-linecap: round;
    transform-box: fill-box;
    transform-origin: center;
  }

  .prop.spin {
    animation: prop var(--prop-dur, 1s) ease-in-out infinite;
  }

  /* A two-bladed propeller seen from the side: the blade's length goes as |cos| of its angle. */
  @keyframes prop {
    50% {
      transform: scaleY(0.12);
    }
  }

  .route-line {
    stroke: var(--sea);
    stroke-width: 1;
    stroke-dasharray: 4 3;
  }

  .route-end {
    fill: var(--sea);
  }

  .route-ship {
    fill: var(--ink);
  }

  @media (prefers-reduced-motion: reduce) {
    .flow,
    .prop.spin {
      animation: none;
    }
  }

  /* Callout type, in drawing units so it scales with the drawing. */
  .head {
    font-size: 13px;
    fill: var(--ink-2);
  }

  .small {
    font-size: 10px;
  }

  text.lbl.small {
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

  .note.small {
    font-size: 11.5px;
  }

  .ref {
    font: 600 10px var(--label);
    fill: var(--sea);
  }

  .bar {
    fill: var(--ink);
    transition: width var(--motion);
  }

  .over .bar {
    fill: var(--red);
  }

  .over .weight-text,
  .draught.over .val,
  .draught.over .head {
    fill: var(--red);
  }

  .draught .head {
    fill: var(--sea);
  }

  .wl {
    fill: var(--sea);
  }

  .wl-text {
    fill: var(--sea) !important;
  }

  .limit {
    stroke: var(--red);
    stroke-width: 1;
    stroke-dasharray: 3 2;
  }

  .limit-text {
    fill: var(--red);
  }

  .warn path {
    fill: var(--amber);
  }

  /* Amber, darkened for contrast on the paper. */
  .warn text {
    font: 600 13px var(--text);
    fill: #a9531b;
    paint-order: stroke;
    stroke: var(--paper);
    stroke-width: 4px;
    stroke-linejoin: round;
  }
</style>
