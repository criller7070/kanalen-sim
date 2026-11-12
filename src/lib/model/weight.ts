/**
 * Weight & draught: what the new battery adds compared with today's, and how much deeper the ferry floats.
 * The trim water (≈ 56 t) is kept constant – it is only shifted between tanks, never a weight saving.
 */
import { MODULES, TODAY, type Params } from './defaults';

export interface Weight {
  /** New battery incl. racks, cooling and cabling (installation factor). */
  newBattery_t: number;
  todayBattery_t: number;
  /** New battery − today's battery. */
  added_t: number;
  /** Added weight ÷ tonnes per cm immersion. */
  extraDraught_cm: number;
  newDraught_m: number;
  /** The new draught is within what the route allows. */
  withinLimit: boolean;
  /** Centimetres left to the maximum draught (negative when exceeded). */
  margin_cm: number;
  /** Added weight as a percentage of the maximum payload. */
  pctOfPayload: number;
}

export function weight(p: Params): Weight {
  const newBattery_t = (p.batteryModules * MODULES[p.moduleType].kg * p.installFactor) / 1000;
  const todayBattery_t = (TODAY.batteryModules * MODULES[TODAY.moduleType].kg * p.installFactor) / 1000;
  const added_t = newBattery_t - todayBattery_t;
  const extraDraught_cm = p.tpc_tPerCm > 0 ? added_t / p.tpc_tPerCm : 0;
  const newDraught_m = p.draught_m + extraDraught_cm / 100;
  return {
    newBattery_t,
    todayBattery_t,
    added_t,
    extraDraught_cm,
    newDraught_m,
    withinLimit: newDraught_m <= p.maxDraught_m + 1e-9,
    margin_cm: (p.maxDraught_m - newDraught_m) * 100,
    pctOfPayload: p.maxPayload_t > 0 ? (added_t / p.maxPayload_t) * 100 : 0
  };
}
