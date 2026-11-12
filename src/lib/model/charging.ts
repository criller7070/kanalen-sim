/** Battery limits and shore charging at Thyborøn (the only quay with a charger). */
import { ZPP800, type Params } from './defaults';

/** The band the battery is allowed to use, in kWh. Below `min` the diesel generators take over. */
export function socLimits_kWh(p: Pick<Params, 'batteryCapacity_kWh' | 'socMin_pct' | 'socMax_pct'>) {
  const min = (p.batteryCapacity_kWh * p.socMin_pct) / 100;
  const max = Math.max(min, (p.batteryCapacity_kWh * p.socMax_pct) / 100);
  return { min, max, usable: max - min };
}

export interface Charging {
  /** Charging power used when plugged in = min(charger kW, max C × capacity). */
  power_kW: number;
  /** At daytime stops: `power_kW`, or 0 when the cable is only connected overnight. */
  dayPower_kW: number;
  /** Overnight at Thyborøn. */
  nightPower_kW: number;
  /** The battery's C-rate, not the charger, is the limit. */
  cLimited: boolean;
  /** C-rate of the charging power used. */
  cRate: number;
  /** Net into the battery at a daytime stop: the quay load is served first. */
  intoBattery_kW: number;
  /** DC current at the chosen voltage: I = P / V. */
  current_A: number;
  /** Above the ZPP800's continuous rating. */
  overCurrent: boolean;
  /** Above the ZPP800's DC voltage rating. */
  overVoltage: boolean;
  /** What the grid has to deliver: power ÷ charging efficiency. */
  grid_kW: number;
}

export function charging(p: Params): Charging {
  const cMax_kW = p.maxC * p.batteryCapacity_kWh;
  const power_kW = Math.max(0, Math.min(p.charger_kW, cMax_kW));
  const current_A = p.chargeVoltage_V > 0 ? (power_kW * 1000) / p.chargeVoltage_V : 0;
  return {
    power_kW,
    dayPower_kW: p.daytimeCharging ? power_kW : 0,
    nightPower_kW: power_kW,
    cLimited: p.charger_kW > cMax_kW + 1e-9,
    cRate: p.batteryCapacity_kWh > 0 ? power_kW / p.batteryCapacity_kWh : 0,
    intoBattery_kW: Math.max(0, power_kW - p.quayPower_kW),
    current_A,
    overCurrent: current_A > ZPP800.dcContinuous_A,
    overVoltage: p.chargeVoltage_V > ZPP800.dcMax_V,
    grid_kW: p.chargeEfficiency > 0 ? power_kW / p.chargeEfficiency : power_kW
  };
}
