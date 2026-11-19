/**
 * Weight & draught: what the new battery adds compared with today's, and how much deeper the ferry floats.
 * Both batteries are weighed the same way: modules × module mass. There is no installation factor: the group
 * expects the modular setup to add little on top of the modules (18 Nov 2026).
 * The trim water (≈ 56 t) is kept constant – it is only shifted between tanks, never a weight saving.
 */
import { MODULES, TODAY, type Params } from './defaults';

export interface Weight {
  /** New battery: its modules' mass. */
  newBattery_t: number;
  /** Today's 24 PBES modules, weighed the same way. */
  todayBattery_t: number;
  /** New battery − today's battery: the old one comes out. */
  added_t: number;
  /** Added weight ÷ tonnes per cm immersion. */
  extraDraught_cm: number;
  newDraught_m: number;
  /** The new draught is within the maximum draught the route allows. */
  withinDraught: boolean;
  /** Centimetres left to the maximum draught (negative when exceeded). */
  draughtMargin_cm: number;
  /** The added weight is within the extra weight the ferry may carry. */
  withinWeight: boolean;
  /** Tonnes left to the extra-weight limit (negative when exceeded). */
  weightMargin_t: number;
  /** Added weight as a percentage of the maximum payload. */
  pctOfPayload: number;
}

const modules_t = (modules: number, kgPerModule: number) => (modules * kgPerModule) / 1000;

export function weight(p: Params): Weight {
  const newBattery_t = modules_t(p.batteryModules, MODULES[p.moduleType].kg);
  const todayBattery_t = modules_t(TODAY.batteryModules, MODULES[TODAY.moduleType].kg);
  const added_t = newBattery_t - todayBattery_t;
  const extraDraught_cm = p.tpc_tPerCm > 0 ? added_t / p.tpc_tPerCm : 0;
  const newDraught_m = p.draught_m + extraDraught_cm / 100;
  return {
    newBattery_t,
    todayBattery_t,
    added_t,
    extraDraught_cm,
    newDraught_m,
    withinDraught: newDraught_m <= p.maxDraught_m + 1e-9,
    draughtMargin_cm: (p.maxDraught_m - newDraught_m) * 100,
    withinWeight: added_t <= p.maxAddedWeight_t + 1e-9,
    weightMargin_t: p.maxAddedWeight_t - added_t,
    pctOfPayload: p.maxPayload_t > 0 ? (added_t / p.maxPayload_t) * 100 : 0
  };
}
