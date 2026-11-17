/**
 * The ship profile's geometry, in the profile's viewBox units (after the reference render, `reference-ga.html`).
 * The deck runs from x = 80 to 920 at y = 142, the waterline is y = 166, and frames 0–72 are spaced 11.33 apart.
 */
import { BATTERY_ROOMS, SHIP } from '../../model/defaults';

/** x of a frame number (frames 0–72). */
export function frameX(frame: number): number {
  return 92 + 11.33 * frame;
}

/** The deck, end to end, is the ferry's 45.9 m length over all. */
export const DECK = { from: 80, to: 920, y: 142 } as const;
export const WATERLINE_Y = 166;
export const UNITS_PER_METRE = (DECK.to - DECK.from) / SHIP.length_m;

export interface Slot {
  room: 0 | 1;
  stack: number;
  /** 0 = bottom of the stack. */
  slot: number;
}

/** Thyborøn-end room gets ⌈n/2⌉ modules, Agger-end room ⌊n/2⌋; stacks of 16, filled bottom-up. */
export function moduleSlots(modules: number): Slot[] {
  const n = Math.max(0, Math.floor(modules));
  const per = BATTERY_ROOMS.modulesPerStack;
  const out: Slot[] = [];
  for (const [room, count] of [[0, Math.ceil(n / 2)], [1, Math.floor(n / 2)]] as const) {
    for (let i = 0; i < count; i++) out.push({ room, stack: Math.floor(i / per), slot: i % per });
  }
  return out;
}

/** Modules in each stack, room by room: 120 → [[16, 16, 16, 12], [16, 16, 16, 12]]. */
export function roomStacks(modules: number): number[][] {
  const rooms: number[][] = [[], []];
  for (const s of moduleSlots(modules)) rooms[s.room][s.stack] = (rooms[s.room][s.stack] ?? 0) + 1;
  return rooms;
}

/** How many of the slots show as charged at this state of charge. */
export function filled(slots: readonly unknown[], soc_pct: number): number {
  return Math.round((slots.length * soc_pct) / 100);
}

/** How far the hull sinks in the drawing for the extra draught, exaggerated (×10) so a centimetre shows. */
export function waterlineShift(extraDraught_cm: number, unitsPerMetre: number, exaggeration = 10): number {
  return (extraDraught_cm / 100) * unitsPerMetre * exaggeration;
}

/** Share of a limit bar to fill: 0–1, full when over the limit. */
export function barShare(value: number, limit: number): number {
  if (!(limit > 0)) return 0;
  return Math.min(1, Math.max(0, value / limit));
}

/** The ZPP800 arm pivots at the top of the tower; plugged in, its tip is over the ship's socket. */
export const ARM_PIVOT = { x: 40, y: -50 } as const;
const ARM_REACH = { x: 222, y: 142 } as const;

/** The arm's tip: telescoped in (0, parked clear of the ship) to fully out (1, at the socket). */
export function armTip(arm: number): { x: number; y: number } {
  const k = 0.45 + 0.55 * Math.min(1, Math.max(0, arm));
  return { x: ARM_PIVOT.x + ARM_REACH.x * k, y: ARM_PIVOT.y + ARM_REACH.y * k };
}

/** Today's shore cable: it leaves the quay's grid box and ends at a socket on the ship's bow deck. */
export const CABLE_FROM = { x: -68, y: 130 } as const;
export const CABLE_SOCKET = { x: 88, y: 134 } as const;
/** Where the cable's free end lies on the quay when unplugged. */
const CABLE_REST = { x: -30, y: 139 } as const;

/** The cable's free end: resting on the quay (0) to plugged into the ship's socket (1). */
export function cableEnd(plug: number): { x: number; y: number } {
  const k = Math.min(1, Math.max(0, plug));
  return { x: CABLE_REST.x + (CABLE_SOCKET.x - CABLE_REST.x) * k, y: CABLE_REST.y + (CABLE_SOCKET.y - CABLE_REST.y) * k };
}

/** The cable as an SVG path from the grid box to its free end, sagging onto the quay between. */
export function cablePath(plug: number): string {
  const e = cableEnd(plug);
  return `M${CABLE_FROM.x} ${CABLE_FROM.y} Q${(CABLE_FROM.x + e.x) / 2} 152 ${e.x} ${e.y}`;
}
