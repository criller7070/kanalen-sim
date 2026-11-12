/**
 * Sailing: propulsion power, crossing time and energy per crossing.
 *
 * The weather sets the power at the reference speed (`withWeather` in defaults.ts): at 10.5 kn a crossing
 * of 1.6 nm takes 11.6 min and 40 / 51.3 / 60 kWh (calm / normal / windy). The crossing is the same in
 * both directions (the ferry is double-ended and never turns).
 */
import { KN_TO_MS, type Params } from './defaults';

type SailingParams = Pick<
  Params,
  | 'routeDistance_m'
  | 'cruiseSpeed_kn'
  | 'manoeuvreTime_min'
  | 'manoeuvreEnergy_kWh'
  | 'refPower_kW'
  | 'refSpeed_kn'
  | 'speedExponent'
  | 'maxPropulsion_kW'
  | 'hotelLoad_kW'
>;

/** Propeller law: P(v) = refPower · (v / refSpeed)^exponent. Not capped. */
export function propulsionPower_kW(p: SailingParams, speed_kn: number): number {
  if (speed_kn <= 0) return 0;
  return p.refPower_kW * Math.pow(speed_kn / p.refSpeed_kn, p.speedExponent);
}

/** The highest speed the installed propulsion can deliver. */
export function maxSpeed_kn(p: SailingParams): number {
  return p.refSpeed_kn * Math.pow(p.maxPropulsion_kW / p.refPower_kW, 1 / p.speedExponent);
}

export interface Crossing {
  /** The speed asked for. */
  requestedSpeed_kn: number;
  /** The speed actually sailed (capped by the installed propulsion). */
  speed_kn: number;
  /** The requested speed needs more than the installed propulsion. */
  capped: boolean;
  /** Propulsion power while cruising. */
  power_kW: number;
  cruiseTime_min: number;
  /** Cruise + manoeuvre, berth to berth. */
  time_min: number;
  cruiseEnergy_kWh: number;
  manoeuvreEnergy_kWh: number;
  hotelEnergy_kWh: number;
  /** Cruise + manoeuvre + hotel. */
  energy_kWh: number;
  /** Energy ÷ time: what the crossing draws on average. */
  avgPower_kW: number;
}

/** One crossing at `speed_kn` (default: the cruise speed). */
export function crossing(p: SailingParams, speed_kn: number = p.cruiseSpeed_kn): Crossing {
  const vMax = maxSpeed_kn(p);
  const capped = speed_kn > vMax + 1e-9;
  const v = Math.max(0.1, capped ? vMax : speed_kn);
  const power_kW = Math.min(propulsionPower_kW(p, v), p.maxPropulsion_kW);
  const cruiseTime_min = p.routeDistance_m / (v * KN_TO_MS) / 60;
  const time_min = cruiseTime_min + p.manoeuvreTime_min;
  const cruiseEnergy_kWh = (power_kW * cruiseTime_min) / 60;
  const hotelEnergy_kWh = (p.hotelLoad_kW * time_min) / 60;
  const energy_kWh = cruiseEnergy_kWh + p.manoeuvreEnergy_kWh + hotelEnergy_kWh;
  return {
    requestedSpeed_kn: speed_kn,
    speed_kn: v,
    capped,
    power_kW,
    cruiseTime_min,
    time_min,
    cruiseEnergy_kWh,
    manoeuvreEnergy_kWh: p.manoeuvreEnergy_kWh,
    hotelEnergy_kWh,
    energy_kWh,
    avgPower_kW: time_min > 0 ? (energy_kWh * 60) / time_min : 0
  };
}

export interface SweepPoint {
  speed_kn: number;
  energy_kWh: number;
  time_min: number;
}

/** Energy and time per crossing across a speed range, for the "energy vs speed" chart. */
export function speedSweep(p: SailingParams, from_kn = 2, to_kn = 10.5, step_kn = 0.25): SweepPoint[] {
  const points: SweepPoint[] = [];
  const steps = Math.round((to_kn - from_kn) / step_kn);
  for (let i = 0; i <= steps; i++) {
    const speed_kn = Math.round((from_kn + i * step_kn) * 100) / 100;
    const c = crossing(p, speed_kn);
    points.push({ speed_kn, energy_kWh: c.energy_kWh, time_min: c.time_min });
  }
  return points;
}

/**
 * Relative change (−0.33 = −33 %) in propulsion power, cruise time and cruise energy when the speed
 * goes from `from_kn` to `to_kn`. Power ∝ vⁿ and time ∝ 1/v, so energy per distance ∝ vⁿ⁻¹.
 */
export function speedChange(exponent: number, from_kn: number, to_kn: number) {
  const r = to_kn / from_kn;
  return {
    power: Math.pow(r, exponent) - 1,
    time: 1 / r - 1,
    energy: Math.pow(r, exponent - 1) - 1
  };
}
