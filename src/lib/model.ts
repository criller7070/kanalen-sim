/**
 * Kanalen e-ferry model: sailing power, battery, charging, a day of service, yearly economy and weight.
 *
 * Pure functions only (no UI, no globals) so that everything here is covered by `model.test.ts`.
 * Units: kn, m, min, kW, kWh, V, A, t, kr. 1 kn = 0.5144 m/s.
 */
import {
  CHEMISTRIES,
  CONNECTOR,
  SLACK_HEADWAY_MIN,
  TIMETABLE,
  TODAY,
  type DayTypeId,
  type Params,
  type QuayId,
  type RealDayTypeId
} from './defaults';

export const KN_TO_MS = 0.5144;
/** At or below this speed over ground a crossing is flagged as not sailable. */
export const MIN_SOG_KN = 0.5;
const MIN_PER_DAY = 24 * 60;

export const QUAY_NAME: Record<QuayId, string> = { thyboron: 'Thyborøn', agger: 'Agger' };

// ---------------------------------------------------------------------------
// 1. Sailing / power
// ---------------------------------------------------------------------------

/** TA = Thyborøn → Agger, AT = Agger → Thyborøn. */
export type Direction = 'TA' | 'AT';

export interface Crossing {
  direction: Direction;
  /** Speed through the water. */
  speed_kn: number;
  /** Speed over ground (speed ± current). */
  sog_kn: number;
  sogTooLow: boolean;
  /** Propulsion power at `speed_kn` (hotel load not included). */
  power_kW: number;
  /** Propulsion power is above the installed maximum. */
  overPower: boolean;
  cruiseTime_min: number;
  /** Cruise time + manoeuvre time. */
  crossingTime_min: number;
  cruiseEnergy_kWh: number;
  manoeuvreEnergy_kWh: number;
  hotelEnergy_kWh: number;
  /** cruise + manoeuvre + hotel. */
  energy_kWh: number;
}

/** Propeller law: P(v) = refPower · (v / refSpeed)^exponent. */
export function propulsionPower_kW(p: Params, speed_kn: number): number {
  if (speed_kn <= 0) return 0;
  return p.refPower_kW * Math.pow(speed_kn / p.refSpeed_kn, p.speedExponent);
}

/** Highest speed through the water the installed propulsion can deliver. */
export function maxSpeed_kn(p: Params): number {
  return p.refSpeed_kn * Math.pow(p.maxPropulsion_kW / p.refPower_kW, 1 / p.speedExponent);
}

/** The current helps on Thyborøn → Agger and hinders on the way back. */
export function speedOverGround_kn(p: Params, speed_kn: number, dir: Direction): number {
  return dir === 'TA' ? speed_kn + p.current_kn : speed_kn - p.current_kn;
}

/** One crossing at `speed_kn`. A speed over ground ≤ 0.5 kn is flagged and computed as 0.5 kn. */
export function crossing(p: Params, speed_kn: number, dir: Direction): Crossing {
  const sog_kn = speedOverGround_kn(p, speed_kn, dir);
  const sogTooLow = sog_kn <= MIN_SOG_KN;
  const cruiseTime_min = p.routeDistance_m / (Math.max(sog_kn, MIN_SOG_KN) * KN_TO_MS) / 60;
  const crossingTime_min = cruiseTime_min + p.manoeuvreTime_min;
  const power_kW = propulsionPower_kW(p, speed_kn);
  const cruiseEnergy_kWh = (power_kW * cruiseTime_min) / 60;
  const hotelEnergy_kWh = (p.hotelLoad_kW * crossingTime_min) / 60;
  return {
    direction: dir,
    speed_kn,
    sog_kn,
    sogTooLow,
    power_kW,
    overPower: power_kW > p.maxPropulsion_kW + 1e-9,
    cruiseTime_min,
    crossingTime_min,
    cruiseEnergy_kWh,
    manoeuvreEnergy_kWh: p.manoeuvreEnergy_kWh,
    hotelEnergy_kWh,
    energy_kWh: cruiseEnergy_kWh + p.manoeuvreEnergy_kWh + hotelEnergy_kWh
  };
}

export interface SailingSummary {
  ta: Crossing;
  at: Crossing;
  /** Mean of the two directions. */
  avgTime_min: number;
  avgEnergy_kWh: number;
  maxSpeed_kn: number;
  /** Battery discharge C-rate if propulsion + hotel load came from the battery alone. */
  dischargeC: number;
}

export function sailing(p: Params, speed_kn = p.cruiseSpeed_kn): SailingSummary {
  const ta = crossing(p, speed_kn, 'TA');
  const at = crossing(p, speed_kn, 'AT');
  return {
    ta,
    at,
    avgTime_min: (ta.crossingTime_min + at.crossingTime_min) / 2,
    avgEnergy_kWh: (ta.energy_kWh + at.energy_kWh) / 2,
    maxSpeed_kn: maxSpeed_kn(p),
    dischargeC: p.batteryCapacity_kWh > 0 ? (ta.power_kW + p.hotelLoad_kW) / p.batteryCapacity_kWh : Infinity
  };
}

export interface SweepPoint {
  speed_kn: number;
  /** Mean energy per crossing; null where a direction cannot be sailed. */
  energy_kWh: number | null;
  time_min: number | null;
  overPower: boolean;
}

/** Energy and crossing time across a speed range, for the "energy vs speed" chart. */
export function speedSweep(p: Params, from_kn = 4, to_kn = 11, step_kn = 0.25): SweepPoint[] {
  const points: SweepPoint[] = [];
  for (let v = from_kn; v <= to_kn + 1e-9; v += step_kn) {
    const s = sailing(p, v);
    const ok = !s.ta.sogTooLow && !s.at.sogTooLow;
    points.push({
      speed_kn: Math.round(v * 100) / 100,
      energy_kWh: ok ? s.avgEnergy_kWh : null,
      time_min: ok ? s.avgTime_min : null,
      overPower: s.ta.overPower
    });
  }
  return points;
}

/**
 * Relative change (e.g. −0.49 = −49 %) in propulsion power, cruise time and cruise energy when the
 * speed goes from `from_kn` to `to_kn`. Power ∝ vⁿ, time ∝ 1/v, so energy per distance ∝ vⁿ⁻¹.
 */
export function speedChange(exponent: number, from_kn: number, to_kn: number) {
  const r = to_kn / from_kn;
  return {
    power: Math.pow(r, exponent) - 1,
    time: 1 / r - 1,
    energy: Math.pow(r, exponent - 1) - 1
  };
}

// ---------------------------------------------------------------------------
// 2. Battery
// ---------------------------------------------------------------------------

export function socLimits_kWh(p: Params) {
  const min = (p.batteryCapacity_kWh * p.socMin_pct) / 100;
  const max = Math.max(min, (p.batteryCapacity_kWh * p.socMax_pct) / 100);
  return { min, max, usable: max - min };
}

/** Max charge power = max C-rate × capacity. */
export function maxChargePower_kW(p: Params): number {
  return p.maxC * p.batteryCapacity_kWh;
}

// ---------------------------------------------------------------------------
// 3. Charging
// ---------------------------------------------------------------------------

export interface Charger {
  quay: QuayId;
  /** Switched on with more than 0 kVA. */
  active: boolean;
  kVA: number;
  /** kVA × power factor. */
  shore_kW: number;
  /** min(kVA·pf·eff, maxC·capacity): what the battery takes when nothing else draws power (overnight). */
  intoBattery_kW: number;
  /** While docked, shore power covers the dock load first and the rest charges the battery. */
  dockedIntoBattery_kW: number;
  /** The battery's C-rate, not the charger, is the limit. */
  cLimited: boolean;
  /** C-rate actually used while docked. */
  cRate: number;
  /** DC: I = P / V. AC: current per phase, I = P / (√3 · V · pf). */
  current_A: number;
  /** ⌈current / amps per cable⌉ (per phase for AC). */
  cables: number;
  ratingContinuous_A: number;
  overContinuous: boolean;
  /** DC only: above the connector's peak rating. */
  overPeak: boolean;
  overVoltage: boolean;
  tooManyCables: boolean;
}

export function charger(p: Params, quay: QuayId): Charger {
  const on = quay === 'thyboron' ? p.thyboronOn : p.aggerOn;
  const kVA = Math.max(0, quay === 'thyboron' ? p.thyboron_kVA : p.agger_kVA);
  const active = on && kVA > 0;
  const shore_kW = active ? kVA * p.powerFactor : 0;
  const cMax_kW = maxChargePower_kW(p);
  const intoBattery_kW = Math.min(shore_kW * p.chargeEfficiency, cMax_kW);
  const dockedWanted_kW = Math.max(0, shore_kW - p.dockPower_kW) * p.chargeEfficiency;
  const dockedIntoBattery_kW = Math.min(dockedWanted_kW, cMax_kW);

  const isDC = p.currentType === 'DC';
  const current_A =
    shore_kW <= 0 || p.voltage_V <= 0
      ? 0
      : isDC
        ? (shore_kW * 1000) / p.voltage_V
        : (shore_kW * 1000) / (Math.sqrt(3) * p.voltage_V * p.powerFactor);
  const cables = current_A > 0 && p.ampsPerCable > 0 ? Math.ceil(current_A / p.ampsPerCable - 1e-9) : 0;
  const ratingContinuous_A = isDC ? CONNECTOR.dcContinuous_A : CONNECTOR.acContinuousPerPhase_A;

  return {
    quay,
    active,
    kVA,
    shore_kW,
    intoBattery_kW,
    dockedIntoBattery_kW,
    cLimited: active && dockedWanted_kW > cMax_kW + 1e-9,
    cRate: p.batteryCapacity_kWh > 0 ? dockedIntoBattery_kW / p.batteryCapacity_kWh : 0,
    current_A,
    cables,
    ratingContinuous_A,
    overContinuous: current_A > ratingContinuous_A,
    overPeak: isDC && current_A > CONNECTOR.dcPeak_A,
    overVoltage: active && p.voltage_V > (isDC ? CONNECTOR.dcMax_V : CONNECTOR.acMax_V),
    tooManyCables: cables > CONNECTOR.maxCables
  };
}

export function chargers(p: Params): Record<QuayId, Charger> {
  return { thyboron: charger(p, 'thyboron'), agger: charger(p, 'agger') };
}

// ---------------------------------------------------------------------------
// 4. Timetable & day simulation
// ---------------------------------------------------------------------------

/** "HH:MM" → minutes after midnight (NaN if malformed). */
export function parseTime(hhmm: string): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return NaN;
  const h = Number(m[1]);
  const min = Number(m[2]);
  return h < 24 && min < 60 ? h * 60 + min : NaN;
}

/** Minutes after midnight → "HH:MM" (wraps past midnight). */
export function formatTime(minutes: number): string {
  const total = Math.round(minutes);
  const m = ((total % MIN_PER_DAY) + MIN_PER_DAY) % MIN_PER_DAY;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/** Thyborøn departures (minutes after midnight) for a day type; "custom" uses first/last/headway. */
export function thyboronDepartures(p: Params, dayType: DayTypeId = p.dayType): number[] {
  if (dayType !== 'custom') return TIMETABLE[dayType].departures.map(parseTime);
  const first = parseTime(p.customFirst);
  const last = parseTime(p.customLast);
  const headway = p.customHeadway_min;
  if (!Number.isFinite(first) || !Number.isFinite(last) || last < first || !(headway >= 5)) return [];
  const out: number[] = [];
  for (let t = first; t <= last && out.length < 100; t += headway) out.push(t);
  return out;
}

export interface SocPoint {
  /** Minutes after midnight. */
  t: number;
  soc_pct: number;
}

/** One crossing plus the dock stop that follows it. */
export interface Leg {
  n: number;
  roundTrip: number;
  direction: Direction;
  from: string;
  to: string;
  scheduled: number;
  depart: number;
  arrive: number;
  /** Actual departure − scheduled departure. */
  late_min: number;
  speed_kn: number;
  /** Sailed at the slow speed because the next departure is ≥ 50 min away. */
  slow: boolean;
  crossing_min: number;
  energy_kWh: number;
  socDep_pct: number;
  socArr_pct: number;
  /** Quay where the dock stop after this crossing happens. */
  dockQuay: QuayId;
  /** Time at the quay until the next scheduled departure (0 after the last crossing = overnight). */
  dock_min: number;
  /** The crossing arrived after the next scheduled departure (no dock time at all). */
  noDockTime: boolean;
  charged_kWh: number;
  shoreToLoad_kWh: number;
  /** Diesel during the crossing and the dock stop after it. */
  diesel_kWh: number;
  /** SOC when the next crossing departs. */
  socNext_pct: number;
}

export interface Overnight {
  available_min: number;
  needed_kWh: number;
  power_kW: number;
  needed_min: number;
  ok: boolean;
}

export interface DayTotals {
  crossings: number;
  sailing_kWh: number;
  dock_kWh: number;
  /** All energy the ferry needs: crossings + dock load. */
  demand_kWh: number;
  diesel_kWh: number;
  dieselLitres: number;
  /** demand − diesel (battery + shore power). */
  electric_kWh: number;
  electricShare: number;
  minSoc_pct: number;
  endSoc_pct: number;
  /** Energy taken out of the battery (for cycle counting). */
  discharged_kWh: number;
  charged_kWh: Record<QuayId, number>;
  shoreToLoad_kWh: Record<QuayId, number>;
  /** Energy bought from the grid during the day (load served + charging ÷ efficiency). */
  dayGrid_kWh: number;
  /** Energy bought overnight to bring the battery back to socMax. */
  overnightGrid_kWh: number;
  grid_kWh: number;
  lateDepartures: number;
  maxLate_min: number;
  noDockTime: number;
}

export interface DayResult {
  departures: number[];
  legs: Leg[];
  soc: SocPoint[];
  totals: DayTotals;
  overnight: Overnight;
  /** Shortest headway / Agger offset (rounded up to 5 min) that leaves dock time at cruise speed. */
  suggestedHeadway_min: number;
  suggestedOffset_min: number;
}

/** Diesel litres per kWh from specific fuel consumption (g/kWh) and density (kg/l). */
export function litresPerKWh(p: Params): number {
  return p.sfc_gPerKWh / 1000 / p.dieselDensity;
}

/**
 * Simulates one day of service.
 *
 * Each round trip: depart Thyborøn → arrive Agger → dock until the Agger departure (Thyborøn + offset)
 * → arrive Thyborøn → dock until the next Thyborøn departure. A late arrival delays the next departure.
 * The battery starts at socMax (overnight charge). Whenever it would drop below socMin, the diesel
 * generators cover the shortfall. At a quay with an active charger, the first `connectionTime_s` runs
 * on the battery; after that shore power covers the dock load and the rest charges the battery
 * (capped by the C-rate and by socMax).
 */
export function simulateDay(p: Params, departures: number[] = thyboronDepartures(p)): DayResult {
  const cap = p.batteryCapacity_kWh;
  const limits = socLimits_kWh(p);
  const ch = chargers(p);
  const pct = (e: number) => (cap > 0 ? (e / cap) * 100 : 0);

  let e = limits.max;
  let minE = e;
  let diesel = 0;
  let discharged = 0;
  const soc: SocPoint[] = [];
  const mark = (t: number) => soc.push({ t, soc_pct: pct(e) });

  /** Draws `energy` evenly over `dur` minutes from t0; diesel covers anything below socMin. Returns diesel kWh. */
  const draw = (energy: number, t0: number, dur: number): number => {
    if (energy <= 0) return 0;
    const available = Math.max(0, e - limits.min);
    if (energy <= available) {
      e -= energy;
      discharged += energy;
      minE = Math.min(minE, e);
      mark(t0 + dur);
      return 0;
    }
    if (available > 0) {
      e = limits.min;
      mark(t0 + (dur * available) / energy);
    }
    e = limits.min;
    minE = Math.min(minE, e);
    discharged += available;
    const shortfall = energy - available;
    diesel += shortfall;
    mark(t0 + dur);
    return shortfall;
  };

  /** Charges at `power_kW` for `dur` minutes from t0, up to socMax. Returns kWh into the battery. */
  const charge = (power_kW: number, t0: number, dur: number): number => {
    if (power_kW <= 0 || dur <= 0) return 0;
    const room = Math.max(0, limits.max - e);
    const want = (power_kW * dur) / 60;
    if (want <= room) {
      e += want;
      mark(t0 + dur);
      return want;
    }
    e = limits.max;
    if (room > 0) mark(t0 + (dur * room) / want);
    mark(t0 + dur);
    return room;
  };

  const dock = (quay: QuayId, t0: number, dur: number) => {
    const result = { charged: 0, shoreToLoad: 0, diesel: 0 };
    if (dur <= 0) return result;
    const c = ch[quay];
    if (!c.active) {
      result.diesel = draw((p.dockPower_kW * dur) / 60, t0, dur);
    } else {
      const conn = Math.min(dur, Math.max(0, p.connectionTime_s) / 60);
      result.diesel = draw((p.dockPower_kW * conn) / 60, t0, conn);
      const rest = dur - conn;
      const served_kW = Math.min(c.shore_kW, p.dockPower_kW);
      const deficit_kW = p.dockPower_kW - served_kW;
      result.shoreToLoad = (served_kW * rest) / 60;
      if (deficit_kW > 0) result.diesel += draw((deficit_kW * rest) / 60, t0 + conn, rest);
      else result.charged = charge(c.dockedIntoBattery_kW, t0 + conn, rest);
    }
    mark(t0 + dur);
    return result;
  };

  const legs: Leg[] = [];
  let ready = departures[0] ?? 0;
  if (departures.length) mark(departures[0]);

  const sail = (
    dir: Direction,
    roundTrip: number,
    scheduled: number,
    speed_kn: number,
    slow: boolean,
    nextScheduled: number | null
  ) => {
    const c = crossing(p, speed_kn, dir);
    const depart = Math.max(scheduled, ready);
    const socDep_pct = pct(e);
    mark(depart);
    const crossingDiesel = draw(c.energy_kWh, depart, c.crossingTime_min);
    const arrive = depart + c.crossingTime_min;
    const socArr_pct = pct(e);
    const dockQuay: QuayId = dir === 'TA' ? 'agger' : 'thyboron';
    const dock_min = nextScheduled === null ? 0 : Math.max(0, nextScheduled - arrive);
    const d = dock(dockQuay, arrive, dock_min);
    ready = arrive + dock_min;
    legs.push({
      n: legs.length + 1,
      roundTrip,
      direction: dir,
      from: dir === 'TA' ? QUAY_NAME.thyboron : QUAY_NAME.agger,
      to: dir === 'TA' ? QUAY_NAME.agger : QUAY_NAME.thyboron,
      scheduled,
      depart,
      arrive,
      late_min: depart - scheduled,
      speed_kn,
      slow,
      crossing_min: c.crossingTime_min,
      energy_kWh: c.energy_kWh,
      socDep_pct,
      socArr_pct,
      dockQuay,
      dock_min,
      noDockTime: nextScheduled !== null && arrive >= nextScheduled,
      charged_kWh: d.charged,
      shoreToLoad_kWh: d.shoreToLoad,
      diesel_kWh: crossingDiesel + d.diesel,
      socNext_pct: pct(e)
    });
  };

  departures.forEach((dep, i) => {
    const next = departures[i + 1];
    const slow = p.slowWhenSlack && (next === undefined || next - dep >= SLACK_HEADWAY_MIN);
    const speed = slow ? p.slowSpeed_kn : p.cruiseSpeed_kn;
    sail('TA', i + 1, dep, speed, slow, dep + p.aggerOffset_min);
    sail('AT', i + 1, dep + p.aggerOffset_min, speed, slow, next ?? null);
  });

  // Overnight at Thyborøn (assumes no load while laid up).
  const th = ch.thyboron;
  const lastArrival = legs.length ? legs[legs.length - 1].arrive : 0;
  const available_min = departures.length
    ? Math.max(0, departures[0] + MIN_PER_DAY - lastArrival - (th.active ? p.connectionTime_s / 60 : 0))
    : MIN_PER_DAY;
  const needed_kWh = Math.max(0, limits.max - e);
  const needed_min = needed_kWh <= 1e-9 ? 0 : th.intoBattery_kW > 0 ? (needed_kWh / th.intoBattery_kW) * 60 : Infinity;
  const overnight: Overnight = {
    available_min,
    needed_kWh,
    power_kW: th.intoBattery_kW,
    needed_min,
    ok: needed_min <= available_min
  };

  const sum = (f: (l: Leg) => number, filter: (l: Leg) => boolean = () => true) =>
    legs.filter(filter).reduce((acc, l) => acc + f(l), 0);
  const sailing_kWh = sum((l) => l.energy_kWh);
  const dock_kWh = (p.dockPower_kW * sum((l) => l.dock_min)) / 60;
  const demand_kWh = sailing_kWh + dock_kWh;
  const charged_kWh = {
    thyboron: sum((l) => l.charged_kWh, (l) => l.dockQuay === 'thyboron'),
    agger: sum((l) => l.charged_kWh, (l) => l.dockQuay === 'agger')
  };
  const shoreToLoad_kWh = {
    thyboron: sum((l) => l.shoreToLoad_kWh, (l) => l.dockQuay === 'thyboron'),
    agger: sum((l) => l.shoreToLoad_kWh, (l) => l.dockQuay === 'agger')
  };
  const eff = p.chargeEfficiency > 0 ? p.chargeEfficiency : 1;
  const dayGrid_kWh = shoreToLoad_kWh.thyboron + shoreToLoad_kWh.agger + (charged_kWh.thyboron + charged_kWh.agger) / eff;
  const overnightGrid_kWh = needed_kWh / eff;
  const late = legs.map((l) => l.late_min).filter((x) => x > 0.01);

  const ta = crossing(p, p.cruiseSpeed_kn, 'TA').crossingTime_min;
  const at = crossing(p, p.cruiseSpeed_kn, 'AT').crossingTime_min;
  const ceil5 = (x: number) => Math.ceil(x / 5) * 5;
  const suggestedOffset_min = Math.max(p.aggerOffset_min, ceil5(ta + 1));

  return {
    departures,
    legs,
    soc,
    overnight,
    suggestedOffset_min,
    suggestedHeadway_min: ceil5(suggestedOffset_min + at + 1),
    totals: {
      crossings: legs.length,
      sailing_kWh,
      dock_kWh,
      demand_kWh,
      diesel_kWh: diesel,
      dieselLitres: diesel * litresPerKWh(p),
      electric_kWh: demand_kWh - diesel,
      electricShare: demand_kWh > 0 ? (demand_kWh - diesel) / demand_kWh : 1,
      minSoc_pct: pct(minE),
      endSoc_pct: pct(e),
      discharged_kWh: discharged,
      charged_kWh,
      shoreToLoad_kWh,
      dayGrid_kWh,
      overnightGrid_kWh,
      grid_kWh: dayGrid_kWh + overnightGrid_kWh,
      lateDepartures: late.length,
      maxLate_min: late.length ? Math.max(...late) : 0,
      noDockTime: legs.filter((l) => l.noDockTime).length
    }
  };
}

// ---------------------------------------------------------------------------
// 5. Economy (yearly)
// ---------------------------------------------------------------------------

export interface YearTotals {
  byDayType: { id: RealDayTypeId; label: string; days: number; totals: DayTotals }[];
  days: number;
  demand_kWh: number;
  diesel_kWh: number;
  dieselLitres: number;
  grid_kWh: number;
  discharged_kWh: number;
  electricShare: number;
  co2_t: number;
  dieselCost_kr: number;
  dieselMaint_kr: number;
  elCost_kr: number;
  /** diesel + diesel maintenance + electricity. */
  opCost_kr: number;
}

/** Runs every real day type of the timetable and weights it by its number of days in 2026. */
export function simulateYear(p: Params): YearTotals {
  const byDayType = (Object.keys(TIMETABLE) as RealDayTypeId[]).map((id) => ({
    id,
    label: TIMETABLE[id].label,
    days: TIMETABLE[id].daysPerYear,
    totals: simulateDay(p, thyboronDepartures(p, id)).totals
  }));
  const total = (f: (t: DayTotals) => number) => byDayType.reduce((acc, d) => acc + d.days * f(d.totals), 0);
  const demand_kWh = total((t) => t.demand_kWh);
  const diesel_kWh = total((t) => t.diesel_kWh);
  const grid_kWh = total((t) => t.grid_kWh);
  const dieselLitres = diesel_kWh * litresPerKWh(p);
  const dieselCost_kr = dieselLitres * p.dieselPrice_krPerL;
  const dieselMaint_kr = diesel_kWh * p.dieselMaint_krPerKWh;
  const elCost_kr = grid_kWh * p.elPrice_krPerKWh;
  return {
    byDayType,
    days: byDayType.reduce((acc, d) => acc + d.days, 0),
    demand_kWh,
    diesel_kWh,
    dieselLitres,
    grid_kWh,
    discharged_kWh: total((t) => t.discharged_kWh),
    electricShare: demand_kWh > 0 ? 1 - diesel_kWh / demand_kWh : 1,
    co2_t: (dieselLitres * p.co2Diesel_kgPerL + grid_kWh * p.co2Grid_kgPerKWh) / 1000,
    dieselCost_kr,
    dieselMaint_kr,
    elCost_kr,
    opCost_kr: dieselCost_kr + dieselMaint_kr + elCost_kr
  };
}

/**
 * The baseline for the Economy tab: today's battery (156 kWh, 2017 system) and 45 kVA shore connection at
 * Thyborøn, on the same timetable at the same cruise speed. Slow-when-slack is a measure being evaluated,
 * so the baseline keeps sailing at cruise speed.
 */
export function todayParams(p: Params): Params {
  return {
    ...p,
    slowWhenSlack: false,
    chemistry: TODAY.chemistry,
    batteryCapacity_kWh: TODAY.batteryCapacity_kWh,
    kgPerKWh: TODAY.kgPerKWh,
    maxC: TODAY.maxC,
    eurPerKWh: CHEMISTRIES.today.eurPerKWh,
    thyboronOn: true,
    thyboron_kVA: TODAY.thyboron_kVA,
    aggerOn: false,
    agger_kVA: TODAY.agger_kVA
  };
}

/** Annual payment on a loan (annuity). */
export function annuity(principal: number, rate: number, years: number): number {
  if (years <= 0) return principal;
  if (rate === 0) return principal / years;
  return (principal * rate) / (1 - Math.pow(1 + rate, -years));
}

export interface QuayCapex {
  quay: QuayId;
  /** Charger switched on and bigger than what the quay has today. */
  upgraded: boolean;
  charger_kr: number;
  gridFee_kr: number;
  cable_kr: number;
  total_kr: number;
}

export interface Capex {
  /** Battery differs from today's 156 kWh 2017 system. */
  shipUpgraded: boolean;
  battery_kr: number;
  /** Inverter/converter sized to the largest charging power into the battery. */
  inverter_kW: number;
  inverter_kr: number;
  integration_kr: number;
  quays: Record<QuayId, QuayCapex>;
  total_kr: number;
  grant_kr: number;
  net_kr: number;
}

export function capex(p: Params): Capex {
  const ch = chargers(p);
  const shipUpgraded = !(p.chemistry === TODAY.chemistry && p.batteryCapacity_kWh === TODAY.batteryCapacity_kWh);
  const battery_kr = shipUpgraded ? p.batteryCapacity_kWh * p.eurPerKWh * p.eurToDkk : 0;
  const inverter_kW = shipUpgraded ? Math.max(ch.thyboron.intoBattery_kW, ch.agger.intoBattery_kW) : 0;
  const inverter_kr = inverter_kW * p.inverter_eurPerKW * p.eurToDkk;
  const integration_kr = shipUpgraded ? p.shipIntegration_mkr * 1e6 : 0;

  const quay = (q: QuayId): QuayCapex => {
    const c = ch[q];
    const existing_kVA = q === 'thyboron' ? TODAY.thyboron_kVA : TODAY.agger_kVA;
    const upgraded = c.active && c.kVA > existing_kVA;
    const charger_kr = upgraded ? p.charger_mkr * 1e6 : 0;
    const gridFee_kr = upgraded ? c.shore_kW * p.gridFee_krPerKW : 0;
    const cable_kr = upgraded ? p.cableLength_m * p.cable_krPerM : 0;
    return { quay: q, upgraded, charger_kr, gridFee_kr, cable_kr, total_kr: charger_kr + gridFee_kr + cable_kr };
  };
  const quays = { thyboron: quay('thyboron'), agger: quay('agger') };

  const total_kr = battery_kr + inverter_kr + integration_kr + quays.thyboron.total_kr + quays.agger.total_kr;
  const grant_kr = (total_kr * p.grant_pct) / 100;
  return {
    shipUpgraded,
    battery_kr,
    inverter_kW,
    inverter_kr,
    integration_kr,
    quays,
    total_kr,
    grant_kr,
    net_kr: total_kr - grant_kr
  };
}

export interface Economy {
  scenario: YearTotals;
  today: YearTotals;
  capex: Capex;
  /** Annual loan payment on the net CAPEX. */
  annuity_kr: number;
  /** Battery cost ÷ battery lifetime, saved up for the replacement. */
  batteryReserve_kr: number;
  dieselSaved_L: number;
  /** Diesel + diesel maintenance saved vs today. */
  fuelSaving_kr: number;
  extraElectricity_kr: number;
  /** fuelSaving − extraElectricity. */
  opSaving_kr: number;
  /** Financing + battery reserve − operating saving. Positive = costs more per year than today. */
  netAnnual_kr: number;
  /** Net CAPEX ÷ operating saving (Infinity when nothing is saved). */
  payback_years: number;
  co2Saved_t: number;
}

export function economy(p: Params): Economy {
  const scenario = simulateYear(p);
  const today = simulateYear(todayParams(p));
  const cx = capex(p);
  const annuity_kr = annuity(cx.net_kr, p.interest_pct / 100, p.loanYears);
  const batteryReserve_kr = p.batteryLifetime_years > 0 ? cx.battery_kr / p.batteryLifetime_years : 0;
  const fuelSaving_kr = today.dieselCost_kr + today.dieselMaint_kr - (scenario.dieselCost_kr + scenario.dieselMaint_kr);
  const extraElectricity_kr = scenario.elCost_kr - today.elCost_kr;
  const opSaving_kr = fuelSaving_kr - extraElectricity_kr;
  return {
    scenario,
    today,
    capex: cx,
    annuity_kr,
    batteryReserve_kr,
    dieselSaved_L: today.dieselLitres - scenario.dieselLitres,
    fuelSaving_kr,
    extraElectricity_kr,
    opSaving_kr,
    netAnnual_kr: annuity_kr + batteryReserve_kr - opSaving_kr,
    payback_years: opSaving_kr > 0 ? cx.net_kr / opSaving_kr : Infinity,
    co2Saved_t: today.co2_t - scenario.co2_t
  };
}

// ---------------------------------------------------------------------------
// 6. Weight & draught
// ---------------------------------------------------------------------------

export interface Weight {
  newBattery_t: number;
  todayBattery_t: number;
  /** New battery − today's battery (both × installation factor). */
  batteryDelta_t: number;
  dieselRemoved_t: number;
  offsets_t: number;
  /** Battery delta − diesel, ballast and generator removed. */
  net_t: number;
  draught_cm: number;
  newDraught_m: number;
  pctDwt: number;
  carsLost: number;
  notHeavier: boolean;
}

export function weight(p: Params): Weight {
  const newBattery_t = (p.batteryCapacity_kWh * p.kgPerKWh * p.installFactor) / 1000;
  const todayBattery_t = (TODAY.batteryCapacity_kWh * TODAY.kgPerKWh * p.installFactor) / 1000;
  const batteryDelta_t = newBattery_t - todayBattery_t;
  const dieselRemoved_t = p.dieselRemoved_m3 * p.dieselDensity;
  const offsets_t = dieselRemoved_t + p.ballastRemoved_t + p.generatorRemoved_t;
  const net_t = batteryDelta_t - offsets_t;
  const draught_cm = p.tpc_tPerCm > 0 ? net_t / p.tpc_tPerCm : 0;
  return {
    newBattery_t,
    todayBattery_t,
    batteryDelta_t,
    dieselRemoved_t,
    offsets_t,
    net_t,
    draught_cm,
    newDraught_m: p.designDraught_m + draught_cm / 100,
    pctDwt: p.dwt_t > 0 ? (net_t / p.dwt_t) * 100 : 0,
    carsLost: p.carWeight_t > 0 ? Math.max(0, net_t) / p.carWeight_t : 0,
    notHeavier: net_t <= 1e-9
  };
}

// ---------------------------------------------------------------------------
// Warnings
// ---------------------------------------------------------------------------

export type Topic = 'sailing' | 'battery' | 'day' | 'economy' | 'weight';

export interface ModelWarning {
  id: string;
  level: 'error' | 'warning' | 'info';
  topic: Topic;
  text: string;
}

const f1 = (x: number) => x.toFixed(1);
const f0 = (x: number) => Math.round(x).toLocaleString('en-GB');

/** Everything the UI should flag for the current knobs. */
export function collectWarnings(p: Params, day: DayResult = simulateDay(p)): ModelWarning[] {
  const out: ModelWarning[] = [];
  const s = sailing(p);
  const vmax = maxSpeed_kn(p);

  const powerCheck = (speed: number, what: string, id: string) => {
    const power = propulsionPower_kW(p, speed);
    if (power > p.maxPropulsion_kW + 1e-9)
      out.push({
        id,
        level: 'error',
        topic: 'sailing',
        text: `${what} ${f1(speed)} kn needs ${f0(power)} kW – above the ${f0(p.maxPropulsion_kW)} kW installed. Max achievable ≈ ${f1(vmax)} kn.`
      });
  };
  powerCheck(p.cruiseSpeed_kn, 'Cruise speed', 'power-cruise');
  if (p.slowWhenSlack) powerCheck(p.slowSpeed_kn, 'Slow speed', 'power-slow');

  for (const c of [s.ta, s.at])
    if (c.sogTooLow)
      out.push({
        id: `sog-${c.direction}`,
        level: 'error',
        topic: 'sailing',
        text: `${c.direction === 'TA' ? 'Thyborøn → Agger' : 'Agger → Thyborøn'}: speed over ground is only ${f1(c.sog_kn)} kn against a ${f1(Math.abs(p.current_kn))} kn current.`
      });

  if (p.socMin_pct >= p.socMax_pct)
    out.push({ id: 'soc', level: 'error', topic: 'battery', text: 'Min SOC must be below max SOC – the battery has no usable energy.' });

  for (const c of Object.values(chargers(p))) {
    if (!c.active) continue;
    const name = QUAY_NAME[c.quay];
    if (c.cLimited)
      out.push({
        id: `crate-${c.quay}`,
        level: 'warning',
        topic: 'battery',
        text: `${name}: the charger could put ${f0(Math.max(0, c.shore_kW - p.dockPower_kW) * p.chargeEfficiency)} kW into the battery, but ${f0(p.batteryCapacity_kWh)} kWh at ${p.maxC} C only accepts ${f0(maxChargePower_kW(p))} kW.`
      });
    if (c.overVoltage)
      out.push({
        id: `volt-${c.quay}`,
        level: 'error',
        topic: 'battery',
        text: `${name}: ${p.voltage_V} V ${p.currentType} is above the ${CONNECTOR.name} rating (${p.currentType === 'DC' ? CONNECTOR.dcMax_V : CONNECTOR.acMax_V} V).`
      });
    if (c.overContinuous)
      out.push({
        id: `amps-${c.quay}`,
        level: c.overPeak ? 'error' : 'warning',
        topic: 'battery',
        text: `${name}: ${f0(c.current_A)} A${p.currentType === 'AC' ? ' per phase' : ''} is above the ${CONNECTOR.name} continuous rating (${f0(c.ratingContinuous_A)} A${c.overPeak ? `, and above the ${f0(CONNECTOR.dcPeak_A)} A peak` : ''}). Raise the voltage.`
      });
    else if (c.tooManyCables)
      out.push({
        id: `cables-${c.quay}`,
        level: 'warning',
        topic: 'battery',
        text: `${name}: needs ${c.cables} cables at ${p.ampsPerCable} A each – the ${CONNECTOR.name} has ${CONNECTOR.maxCables} at most.`
      });
  }

  const t = day.totals;
  if (!day.departures.length)
    out.push({ id: 'timetable', level: 'error', topic: 'day', text: 'The custom timetable has no departures – check first/last departure and headway.' });
  if (t.noDockTime > 0)
    out.push({
      id: 'dock',
      level: 'error',
      topic: 'day',
      text: `${t.noDockTime} dock stop${t.noDockTime > 1 ? 's have' : ' has'} no time left (crossing longer than the slot), so departures run up to ${f0(t.maxLate_min)} min late. Try a headway of at least ${day.suggestedHeadway_min} min${day.suggestedOffset_min > p.aggerOffset_min ? ` and an Agger offset of ${day.suggestedOffset_min} min` : ''}.`
    });
  if (t.diesel_kWh > 0.05)
    out.push({
      id: 'diesel',
      level: 'warning',
      topic: 'day',
      text: `The battery hits its ${p.socMin_pct} % minimum – the diesel generators cover ${f0(t.diesel_kWh)} kWh (${f0(t.dieselLitres)} l) on this day.`
    });
  if (!day.overnight.ok)
    out.push({
      id: 'overnight',
      level: 'warning',
      topic: 'day',
      text:
        day.overnight.power_kW > 0
          ? `Overnight charging at Thyborøn needs ${f1(day.overnight.needed_min / 60)} h but only ${f1(day.overnight.available_min / 60)} h are available – the battery would not be full in the morning.`
          : 'No charger at Thyborøn – the battery cannot be recharged overnight (the simulation still starts each day full).'
    });

  if (p.chemistry === 'today' && p.batteryCapacity_kWh !== TODAY.batteryCapacity_kWh)
    out.push({
      id: 'today-price',
      level: 'info',
      topic: 'economy',
      text: "\"Today's 2017 system\" has no price, so a bigger battery of that type costs 0 kr. Pick a new chemistry for a realistic CAPEX."
    });
  if (s.dischargeC > p.maxC)
    out.push({
      id: 'discharge-c',
      level: 'info',
      topic: 'battery',
      text: `Sailing on battery alone draws ${f0(s.ta.power_kW + p.hotelLoad_kW)} kW = ${s.dischargeC.toFixed(1)} C. Discharge ratings are not modelled – check the datasheet.`
    });

  return out;
}
