/**
 * One day of service, trip by trip – the algorithm of the spreadsheet's "Chosen solution" sheet.
 *
 * For each round trip (E = energy per crossing, c = crossing time, Pq = quay power, Pc = charging power):
 *   1. The battery leaves Thyborøn with S (first trip: socMax × capacity).
 *   2. Crossing out: S − E. Anything below socMin is covered by the diesel generators.
 *   3. At the Agger quay until the Agger departure (Thyborøn departure + 20 min): S − Pq × time.
 *   4. Crossing back: S − E, diesel again covers anything below socMin.
 *   5. At the Thyborøn quay until the next departure: S + (Pc − Pq) × (time − plug time), capped at socMax.
 *      After the last trip the night charge follows.
 *   Day energy = 2 · trips · E + Pq × (minutes at the quays). Electric share = 1 − diesel ÷ day energy.
 *
 * The same run also writes the TIMELINE: a gap-free list of segments with constant power flows. The
 * animation plays that timeline (`stateAt`), so what is drawn and what is counted cannot disagree.
 *
 * Two details worth knowing:
 *  - The plug time is split in two: half to plug in on arrival, half to unplug before departure. As in the
 *    spreadsheet, no energy is booked during the plug time (1 kWh per stop is left out of the battery
 *    balance but counted in the day energy).
 *  - A late arrival delays the next departure; the timetable itself is not changed.
 */
import type { DayTypeId, Params, QuayId } from './defaults';
import { charging, socLimits_kWh } from './charging';
import { crossing } from './sailing';
import { departures as timetableDepartures, MIN_PER_DAY } from './timetable';

const EPS = 1e-9;

export interface SimOptions {
  /** Day type to simulate (default: the scenario's). */
  dayType?: DayTypeId;
  /** Fix the energy per crossing instead of using the speed model (the spreadsheet uses the measured 55 kWh). */
  energy_kWh?: number;
  /** Fix the crossing time instead of using the speed model. */
  time_min?: number;
}

/**
 * sail  – crossing
 * dock  – at a quay without shore power: the quay load comes from the battery or the generators
 * plug  – connecting or disconnecting the shore connector
 * shore – plugged in: the charger feeds the quay load and the battery
 * night – overnight charge at Thyborøn
 */
export type SegmentKind = 'sail' | 'dock' | 'plug' | 'shore' | 'night';

/** A stretch of the day with constant power flows. Times are minutes after midnight. */
export interface Segment {
  kind: SegmentKind;
  t0: number;
  t1: number;
  /** Round trip this belongs to (1-based). A stop belongs to the trip that arrived. */
  trip: number;
  /** Where the ferry is docked; null while sailing. */
  quay: QuayId | null;
  /** out = Thyborøn → Agger, back = Agger → Thyborøn; null when docked. */
  dir: 'out' | 'back' | null;
  /** For `plug`: connecting or disconnecting. */
  plug: 'in' | 'out' | null;
  /** The whole crossing or stop this segment is part of (a crossing is split where the battery runs out). */
  span0: number;
  span1: number;
  soc0_kWh: number;
  soc1_kWh: number;
  /** Consumption: propulsion + hotel while sailing, quay power when docked. */
  load_kW: number;
  /** > 0 charging, < 0 discharging. */
  battery_kW: number;
  /** Diesel generators. */
  diesel_kW: number;
  /** From the shore charger into the ship. */
  shore_kW: number;
  /** Counters at t0. */
  diesel0_kWh: number;
  shore0_kWh: number;
  crossings0: number;
}

export interface Trip {
  n: number;
  /** Timetable departure from Thyborøn. */
  scheduled: number;
  departThyboron: number;
  arriveAgger: number;
  departAgger: number;
  arriveThyboron: number;
  /** Minutes behind the timetable. */
  lateThyboron_min: number;
  lateAgger_min: number;
  dockAgger_min: number;
  /** Time at Thyborøn before the next departure (0 after the last trip – the night follows). */
  dockThyboron_min: number;
  socDepart_kWh: number;
  socArriveAgger_kWh: number;
  socDepartAgger_kWh: number;
  socArriveThyboron_kWh: number;
  /** Battery when the next trip leaves. */
  socNext_kWh: number;
  /** Into the battery at the Thyborøn stop. */
  charged_kWh: number;
  /** From the charger into the ship at the Thyborøn stop (battery + quay load). */
  shore_kWh: number;
  /** Diesel generators during the two crossings and the two stops. */
  diesel_kWh: number;
}

export interface DayTotals {
  trips: number;
  crossings: number;
  /** 2 · trips · E. */
  sailing_kWh: number;
  /** Minutes at the quays between the first departure and the last arrival. */
  dock_min: number;
  /** Quay power × dock_min. */
  dock_kWh: number;
  /** Day energy = sailing + dock. */
  energy_kWh: number;
  diesel_kWh: number;
  dieselLitres: number;
  /** Day energy − diesel. */
  electric_kWh: number;
  /** 1 − diesel ÷ day energy. */
  electricShare: number;
  /** From the charger into the ship during the day. */
  shore_kWh: number;
  /** Into the battery during the day. */
  charged_kWh: number;
  /** Needed overnight to start the next day full. */
  overnight_kWh: number;
  /** Bought from the grid for this day: (shore + overnight) ÷ charging efficiency. */
  grid_kWh: number;
  /** Lowest battery level of the day. */
  minSoc_kWh: number;
  /** Lowest battery level on arrival at Thyborøn. */
  minArrivalThyboron_kWh: number;
  /** Battery after the last arrival. */
  endSoc_kWh: number;
  lateDepartures: number;
  maxLate_min: number;
}

export interface Overnight {
  /** Charging power available at night. */
  power_kW: number;
  needed_kWh: number;
  /** Infinity without a charger. */
  needed_min: number;
  /** Last arrival → first departure next morning, minus the plug time. */
  available_min: number;
  /** When the battery is full again (minutes after midnight); null if the night is too short. */
  fullAt: number | null;
  ok: boolean;
}

export interface DayResult {
  dayType: DayTypeId;
  /** Thyborøn departures, minutes after midnight. */
  departures: number[];
  /** What one crossing takes in this simulation. */
  crossing: { energy_kWh: number; time_min: number };
  capacity_kWh: number;
  limits: { min: number; max: number; usable: number };
  trips: Trip[];
  segments: Segment[];
  totals: DayTotals;
  overnight: Overnight;
}

type Meta = Pick<Segment, 'kind' | 'trip' | 'quay' | 'dir' | 'plug' | 'span0' | 'span1'>;

export function simulateDay(p: Params, opts: SimOptions = {}): DayResult {
  const dayType = opts.dayType ?? p.dayType;
  const deps = timetableDepartures(dayType);
  const model = crossing(p);
  const E = opts.energy_kWh ?? model.energy_kWh;
  const c = Math.max(EPS, opts.time_min ?? model.time_min);
  const sailPower_kW = (E * 60) / c;
  const limits = socLimits_kWh(p);
  const ch = charging(p);
  const Pq = p.quayPower_kW;
  const plugTime = Math.max(0, p.plugTime_min);
  const half = plugTime / 2;

  let S = limits.max;
  let minSoc = S;
  let diesel = 0;
  let shore = 0;
  let charged = 0;
  let crossings = 0;
  const segments: Segment[] = [];

  /** Keeps the battery exactly on its limits instead of a rounding error away from them. */
  const snap = (x: number) => (Math.abs(x - limits.max) < EPS ? limits.max : Math.abs(x - limits.min) < EPS ? limits.min : x);

  const add = (meta: Meta, t0: number, t1: number, load_kW: number, battery_kW: number, diesel_kW: number, shore_kW: number) => {
    const hours = (t1 - t0) / 60;
    if (hours <= EPS) return;
    const soc1_kWh = snap(S + battery_kW * hours);
    segments.push({ ...meta, t0, t1, soc0_kWh: S, soc1_kWh, load_kW, battery_kW, diesel_kW, shore_kW, diesel0_kWh: diesel, shore0_kWh: shore, crossings0: crossings });
    S = soc1_kWh;
    minSoc = Math.min(minSoc, S);
    diesel += diesel_kW * hours;
    shore += shore_kW * hours;
    if (battery_kW > 0) charged += battery_kW * hours;
  };

  /**
   * Runs a constant load against a constant shore supply for `dur` minutes.
   * Load above the supply comes from the battery until it reaches socMin, then from the generators.
   * Supply above the load charges the battery until socMax, then the charger only covers the load.
   */
  const run = (meta: Omit<Meta, 'span0' | 'span1'>, t0: number, dur: number, load_kW: number, supply_kW: number) => {
    if (dur <= EPS) return;
    const t1 = t0 + dur;
    const m: Meta = { ...meta, span0: t0, span1: t1 };
    const net_kW = load_kW - supply_kW;
    if (net_kW > EPS) {
      const need = (net_kW * dur) / 60;
      const available = Math.max(0, S - limits.min);
      if (available >= need - EPS) add(m, t0, t1, load_kW, -net_kW, 0, supply_kW);
      else {
        const tx = t0 + (dur * available) / need;
        add(m, t0, tx, load_kW, -net_kW, 0, supply_kW);
        S = limits.min;
        minSoc = Math.min(minSoc, S);
        add(m, tx, t1, load_kW, 0, net_kW, supply_kW);
      }
    } else if (net_kW < -EPS) {
      const want = (-net_kW * dur) / 60;
      const room = Math.max(0, limits.max - S);
      if (room >= want - EPS) add(m, t0, t1, load_kW, -net_kW, 0, supply_kW);
      else {
        const tx = t0 + (dur * room) / want;
        add(m, t0, tx, load_kW, -net_kW, 0, supply_kW);
        S = limits.max;
        add(m, tx, t1, load_kW, 0, 0, load_kW);
      }
    } else add(m, t0, t1, load_kW, 0, 0, supply_kW);
  };

  /** A stop at a quay. With shore power: plug in, charge, unplug. Without (or with no time to plug in): on the battery. */
  const stop = (trip: number, quay: QuayId, t0: number, dur: number, supply_kW: number) => {
    const base = { trip, quay, dir: null };
    if (supply_kW > 0 && dur > plugTime + EPS) {
      run({ ...base, kind: 'plug', plug: 'in' }, t0, half, 0, 0);
      run({ ...base, kind: 'shore', plug: null }, t0 + half, dur - plugTime, Pq, supply_kW);
      run({ ...base, kind: 'plug', plug: 'out' }, t0 + dur - half, half, 0, 0);
    } else run({ ...base, kind: 'dock', plug: null }, t0, dur, Pq, 0);
  };

  const sail = (trip: number, dir: 'out' | 'back', t0: number) => {
    run({ kind: 'sail', trip, quay: null, dir, plug: null }, t0, c, sailPower_kW, 0);
    crossings++;
  };

  const trips: Trip[] = [];
  let dock_min = 0;
  let late: number[] = [];
  let ready = deps[0] ?? 0;

  // The ferry lies plugged in overnight and unplugs just before the first departure.
  if (deps.length && ch.nightPower_kW > 0) run({ kind: 'plug', trip: 1, quay: 'thyboron', dir: null, plug: 'out' }, deps[0] - half, half, 0, 0);

  deps.forEach((scheduled, i) => {
    const n = i + 1;
    const diesel0 = diesel;
    const departThyboron = Math.max(scheduled, ready);
    const socDepart_kWh = S;
    sail(n, 'out', departThyboron);
    const arriveAgger = departThyboron + c;
    const socArriveAgger_kWh = S;

    const scheduledAgger = scheduled + p.aggerOffset_min;
    const dockAgger_min = Math.max(0, scheduledAgger - arriveAgger);
    stop(n, 'agger', arriveAgger, dockAgger_min, 0);
    const departAgger = arriveAgger + dockAgger_min;
    const socDepartAgger_kWh = S;

    sail(n, 'back', departAgger);
    const arriveThyboron = departAgger + c;
    const socArriveThyboron_kWh = S;

    const next = deps[i + 1];
    const dockThyboron_min = next === undefined ? 0 : Math.max(0, next - arriveThyboron);
    const shore0 = shore;
    const charged0 = charged;
    if (next !== undefined) stop(n, 'thyboron', arriveThyboron, dockThyboron_min, ch.dayPower_kW);
    ready = arriveThyboron + dockThyboron_min;

    dock_min += dockAgger_min + dockThyboron_min;
    late.push(departThyboron - scheduled, departAgger - scheduledAgger);
    trips.push({
      n,
      scheduled,
      departThyboron,
      arriveAgger,
      departAgger,
      arriveThyboron,
      lateThyboron_min: departThyboron - scheduled,
      lateAgger_min: departAgger - scheduledAgger,
      dockAgger_min,
      dockThyboron_min,
      socDepart_kWh,
      socArriveAgger_kWh,
      socDepartAgger_kWh,
      socArriveThyboron_kWh,
      socNext_kWh: S,
      charged_kWh: charged - charged0,
      shore_kWh: shore - shore0,
      diesel_kWh: diesel - diesel0
    });
  });
  late = late.filter((x) => x > 0.01);

  // --- End of service: totals of the day -----------------------------------
  const sailing_kWh = 2 * trips.length * E;
  const dock_kWh = (Pq * dock_min) / 60;
  const energy_kWh = sailing_kWh + dock_kWh;
  const endSoc_kWh = S;
  const overnight_kWh = Math.max(0, limits.max - S);
  const eff = p.chargeEfficiency > 0 ? p.chargeEfficiency : 1;
  const totals: DayTotals = {
    trips: trips.length,
    crossings,
    sailing_kWh,
    dock_min,
    dock_kWh,
    energy_kWh,
    diesel_kWh: diesel,
    dieselLitres: diesel * p.litresPerKWh,
    electric_kWh: energy_kWh - diesel,
    electricShare: energy_kWh > 0 ? 1 - diesel / energy_kWh : 1,
    shore_kWh: shore,
    charged_kWh: charged,
    overnight_kWh,
    grid_kWh: (shore + overnight_kWh) / eff,
    minSoc_kWh: minSoc,
    minArrivalThyboron_kWh: trips.length ? Math.min(...trips.map((t) => t.socArriveThyboron_kWh)) : S,
    endSoc_kWh,
    lateDepartures: late.length,
    maxLate_min: late.length ? Math.max(...late) : 0
  };

  // --- Night at Thyborøn: plug in and charge back to socMax ----------------
  const lastArrival = trips.length ? trips[trips.length - 1].arriveThyboron : 0;
  const available_min = trips.length ? Math.max(0, deps[0] + MIN_PER_DAY - lastArrival - plugTime) : MIN_PER_DAY;
  const power_kW = ch.nightPower_kW;
  const needed_min = overnight_kWh <= EPS ? 0 : power_kW > 0 ? (overnight_kWh / power_kW) * 60 : Infinity;
  const ok = needed_min <= available_min;
  if (trips.length && power_kW > 0) {
    const n = trips.length;
    run({ kind: 'plug', trip: n, quay: 'thyboron', dir: null, plug: 'in' }, lastArrival, half, 0, 0);
    run({ kind: 'night', trip: n, quay: 'thyboron', dir: null, plug: null }, lastArrival + half, Math.min(needed_min, available_min), 0, power_kW);
  }

  return {
    dayType,
    departures: deps,
    crossing: { energy_kWh: E, time_min: c },
    capacity_kWh: p.batteryCapacity_kWh,
    limits,
    trips,
    segments,
    totals,
    overnight: {
      power_kW,
      needed_kWh: overnight_kWh,
      needed_min,
      available_min,
      fullAt: ok ? lastArrival + half + needed_min : null,
      ok
    }
  };
}

// ---------------------------------------------------------------------------
// The timeline at one instant
// ---------------------------------------------------------------------------

export interface LiveState {
  t: number;
  /** `rest` = lying at Thyborøn before the first departure or after the night charge. */
  kind: SegmentKind | 'rest';
  trip: number;
  quay: QuayId | null;
  dir: 'out' | 'back' | null;
  /** Share of the current crossing completed, linear in time (0 when docked). */
  legProgress: number;
  /** Position on the route, linear in time: 0 = Thyborøn berth, 1 = Agger berth. */
  position: number;
  /** Shore connector: 0 = retracted, 1 = plugged in. */
  plug: number;
  soc_kWh: number;
  soc_pct: number;
  load_kW: number;
  battery_kW: number;
  diesel_kW: number;
  shore_kW: number;
  /** Crossings completed so far. */
  crossings: number;
  /** Counters since the start of the day. */
  diesel_kWh: number;
  shore_kWh: number;
  nextDeparture: { t: number; quay: QuayId } | null;
}

/** Everything the animation needs to draw minute `t` of the day (minutes after midnight). */
export function stateAt(day: DayResult, t: number): LiveState {
  const segs = day.segments;
  const pct = (kWh: number) => (day.capacity_kWh > 0 ? (kWh / day.capacity_kWh) * 100 : 0);
  const connectedAtNight = day.overnight.power_kW > 0 ? 1 : 0;

  let nextDeparture: LiveState['nextDeparture'] = null;
  for (const trip of day.trips) {
    if (trip.departThyboron > t) nextDeparture = { t: trip.departThyboron, quay: 'thyboron' };
    else if (trip.departAgger > t) nextDeparture = { t: trip.departAgger, quay: 'agger' };
    if (nextDeparture) break;
  }

  const rest = (soc_kWh: number, trip: number, crossings: number, diesel_kWh: number, shore_kWh: number): LiveState => ({
    t,
    kind: 'rest',
    trip,
    quay: 'thyboron',
    dir: null,
    legProgress: 0,
    position: 0,
    plug: connectedAtNight,
    soc_kWh,
    soc_pct: pct(soc_kWh),
    load_kW: 0,
    battery_kW: 0,
    diesel_kW: 0,
    shore_kW: 0,
    crossings,
    diesel_kWh,
    shore_kWh,
    nextDeparture
  });

  if (!segs.length || t < segs[0].t0) return rest(segs.length ? segs[0].soc0_kWh : day.limits.max, 0, 0, 0, 0);
  const last = segs[segs.length - 1];
  if (t >= last.t1) {
    const hours = (last.t1 - last.t0) / 60;
    const crossings = last.crossings0 + (last.kind === 'sail' && last.t1 >= last.span1 - EPS ? 1 : 0);
    return rest(last.soc1_kWh, last.trip, crossings, last.diesel0_kWh + last.diesel_kW * hours, last.shore0_kWh + last.shore_kW * hours);
  }

  // Binary search for the segment with t0 ≤ t < t1.
  let lo = 0;
  let hi = segs.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (segs[mid].t0 <= t) lo = mid;
    else hi = mid - 1;
  }
  const s = segs[lo];
  const f = (t - s.t0) / (s.t1 - s.t0);
  const hours = (t - s.t0) / 60;
  const soc_kWh = s.soc0_kWh + (s.soc1_kWh - s.soc0_kWh) * f;
  const legProgress = s.kind === 'sail' ? (t - s.span0) / (s.span1 - s.span0) : 0;
  const position = s.kind === 'sail' ? (s.dir === 'out' ? legProgress : 1 - legProgress) : s.quay === 'agger' ? 1 : 0;
  const plug = s.kind === 'plug' ? (s.plug === 'in' ? f : 1 - f) : s.kind === 'shore' || s.kind === 'night' ? 1 : 0;

  return {
    t,
    kind: s.kind,
    trip: s.trip,
    quay: s.quay,
    dir: s.dir,
    legProgress,
    position,
    plug,
    soc_kWh,
    soc_pct: pct(soc_kWh),
    load_kW: s.load_kW,
    battery_kW: s.battery_kW,
    diesel_kW: s.diesel_kW,
    shore_kW: s.shore_kW,
    crossings: s.crossings0,
    diesel_kWh: s.diesel0_kWh + s.diesel_kW * hours,
    shore_kWh: s.shore0_kWh + s.shore_kW * hours,
    nextDeparture
  };
}
