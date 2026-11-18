/**
 * Frozen test fixtures: the old v2 defaults (11 Nov 2026), written out in full.
 *
 * The algorithm tests (sailing, charging, day, year) were worked out by hand from these numbers, so they
 * keep them even though the simulator itself now runs on the merged spec's defaults. Never import this
 * outside tests, and never change a value here: change `defaults.ts` instead.
 *
 * Fields v2 didn't have get neutral values. The two prices are null rather than v2's placeholders
 * (€700/kWh, 8 kr/l): unknown stays unknown, and the algorithm tests don't read them.
 */
import type { Params } from './defaults';

export const V2: Params = {
  routeDistance_m: 2815,
  cruiseSpeed_kn: 7,
  manoeuvreTime_min: 2.5,
  manoeuvreEnergy_kWh: 8,
  /** v2 measured 187 kW at 7 kn on board; it is not derived from `WEATHER`. */
  weather: 'normal',
  refPower_kW: 187,
  refSpeed_kn: 7,
  speedExponent: 3,
  maxPropulsion_kW: 748,
  hotelLoad_kW: 25,

  moduleType: 'corvus-dolphin-power',
  batteryModules: 96,
  batteryCapacity_kWh: 630,
  maxC: 1.5,
  socMin_pct: 10,
  socMax_pct: 90,
  batteryLife_years: 12,

  charger_kW: 1000,
  daytimeCharging: true,
  plugTime_min: 1,
  quayPower_kW: 60,
  chargeVoltage_V: 800,
  chargeEfficiency: 0.92,

  dayType: 'summer-weekday',
  aggerOffset_min: 20,
  nonStopDays: 20,

  baselineDiesel_L: 168_000,
  baselineEnergy_MWh: 704,
  litresPerKWh: 0.257,
  batteryPrice_eurPerKWh: null,
  dieselPrice_krPerL: null,
  elPrice_krPerKWh: 1.05,
  gensetMaint_krPerKWh: 0.2,
  co2Diesel_kgPerL: 2.68,
  co2Grid_kgPerKWh: 0.1,
  eurToDkk: 7.46,
  dcdc_kW: 1000,
  dcdc_eurPerKW: 105,
  shipIntegration_mkr: 5.0,
  receiver_mkr: 0.5,
  /** v2 had one line, 5.0 M kr, for the ZPP800 tower and the 1 MW charger together. */
  connectorTower_mkr: 5.0,
  powerCabinet_mkr: 0,
  gridConnection_krPerMVA: 1_310_000,
  gridConnection_MVA: 1.05,
  transformer_mkr: 0.6,
  cableLength_m: 500,
  cable_krPerM: 450,
  contingency_pct: 15,
  grant_pct: 25,
  gridPowerCharge_krPerKW: 24.46,
  gridSubscription_kr: 1_700,
  om_pct: 1,
  interest_pct: 3,
  loanYears: 15,
  carsPerYear: 60_000,

  installFactor: 1.4,
  tpc_tPerCm: 5,
  draught_m: 2.1,
  maxDraught_m: 2.4,
  maxAddedWeight_t: 6,
  maxPayload_t: 160,

  fuelTank_L: null,
  emergencyTarget_h: 8
};

/** v2's 840 kWh variant (4 stacks per room), with its longer battery life. */
export const V2_840: Params = { ...V2, batteryCapacity_kWh: 840, batteryLife_years: 14 };
