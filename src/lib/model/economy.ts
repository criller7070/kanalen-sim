/**
 * Yearly economy – the business case from the group's spreadsheet, all amounts in kr, ex VAT.
 *
 * The baseline is today's ferry from its daily log: 168,000 l diesel and 704 MWh a year, scaled up from 27 days of
 * October 2026, so an estimate rather than a measured year. A scenario replaces the share of that energy it sails
 * electric: diesel avoided = baseline litres × electric share, grid energy = baseline MWh × electric share ÷ charging
 * efficiency.
 *
 * Every price is null in defaults.ts until it has a source. A null input makes every figure that depends on it null,
 * never a placeholder number, and `Economy.unknown` names what is missing.
 */
import { TODAY, type Params } from './defaults';
import { simulateYear } from './year';

/** A figure that is null until every input behind it has a source. */
type Maybe = number | null;

/** Annual payment on a loan (annuity). */
export function annuity(principal: number, rate: number, years: number): number {
  if (years <= 0) return principal;
  if (rate === 0) return principal / years;
  return (principal * rate) / (1 - Math.pow(1 + rate, -years));
}

/** The battery differs from today's 156 kWh from 2018. */
const batteryUpgraded = (p: Params) => !(p.moduleType === TODAY.moduleType && p.batteryModules === TODAY.batteryModules);
/** The charger is bigger than today's 39 kW shore cable. */
const chargerUpgraded = (p: Params) => p.charger_kW > TODAY.charger_kW;

const isKnown = (xs: Maybe[]): xs is number[] => xs.every((x) => x !== null);
/** The sum, or null when any term is unknown. */
const sum = (...xs: Maybe[]): Maybe => (isKnown(xs) ? xs.reduce((a, b) => a + b, 0) : null);
/** The product, or null when any factor is unknown. */
const product = (...xs: Maybe[]): Maybe => (isKnown(xs) ? xs.reduce((a, b) => a * b, 1) : null);

/** What a business case can be missing, in the words the sheet uses. */
export type Missing =
  | 'battery price'
  | 'equipment prices'
  | 'grid connection'
  | 'contingency and grant'
  | 'diesel price'
  | 'electricity price'
  | 'grid charges'
  | 'running costs'
  | 'battery life'
  | 'loan terms';

/** Which inputs this scenario needs and does not have. A charger alone never needs the battery price, and so on. */
export function missingInputs(p: Params): Missing[] {
  const ship = batteryUpgraded(p);
  const shore = chargerUpgraded(p);
  if (!ship && !shore) return [];
  const gap = (...xs: Maybe[]) => !isKnown(xs);
  const out: Missing[] = [];
  if (ship && gap(p.batteryPrice_eurPerKWh)) out.push('battery price');
  if ((ship && gap(p.shipIntegration_mkr)) || (shore && gap(p.dcdc_kW, p.dcdc_eurPerKW, p.receiver_mkr, p.connectorTower_mkr, p.powerCabinet_mkr, p.transformer_mkr, p.cableLength_m, p.cable_krPerM)))
    out.push('equipment prices');
  if (shore && gap(p.gridConnection_krPerMVA, p.gridConnection_MVA)) out.push('grid connection');
  if (gap(p.contingency_pct, p.grant_pct)) out.push('contingency and grant');
  if (gap(p.dieselPrice_krPerL)) out.push('diesel price');
  if (gap(p.elPrice_krPerKWh)) out.push('electricity price');
  if (shore && gap(p.gridPowerCharge_krPerKW, p.gridSubscription_kr)) out.push('grid charges');
  if (gap(p.gensetMaint_krPerKWh, p.om_pct)) out.push('running costs');
  if (ship && gap(p.batteryLife_years)) out.push('battery life');
  if (gap(p.interest_pct, p.loanYears)) out.push('loan terms');
  return out;
}

export interface Investment {
  // Ship side – only with a new battery. Every line is null while its price is unknown.
  battery_kr: Maybe;
  shipIntegration_kr: Maybe;
  // Charging side – only with a bigger charger
  dcdc_kr: Maybe;
  receiver_kr: Maybe;
  /** The connector tower (the ZPP800). */
  connectorTower_kr: Maybe;
  /** The power cabinet behind it (the charger itself). */
  powerCabinet_kr: Maybe;
  gridConnection_kr: Maybe;
  transformer_kr: Maybe;
  cable_kr: Maybe;
  /** Every line except the battery, before contingency. */
  excludingBattery_kr: Maybe;
  subtotal_kr: Maybe;
  contingency_kr: Maybe;
  total_kr: Maybe;
  grant_kr: Maybe;
  /** Total − grant: what has to be financed. */
  net_kr: Maybe;
}

export function investment(p: Params): Investment {
  const ship = batteryUpgraded(p);
  const shore = chargerUpgraded(p);
  const battery_kr = ship ? product(p.batteryCapacity_kWh, p.batteryPrice_eurPerKWh, p.eurToDkk) : 0;
  const shipIntegration_kr = ship ? product(p.shipIntegration_mkr, 1e6) : 0;
  const dcdc_kr = shore ? product(p.dcdc_kW, p.dcdc_eurPerKW, p.eurToDkk) : 0;
  const receiver_kr = shore ? product(p.receiver_mkr, 1e6) : 0;
  const connectorTower_kr = shore ? product(p.connectorTower_mkr, 1e6) : 0;
  const powerCabinet_kr = shore ? product(p.powerCabinet_mkr, 1e6) : 0;
  const gridConnection_kr = shore ? product(p.gridConnection_krPerMVA, p.gridConnection_MVA) : 0;
  const transformer_kr = shore ? product(p.transformer_mkr, 1e6) : 0;
  const cable_kr = shore ? product(p.cableLength_m, p.cable_krPerM) : 0;
  const excludingBattery_kr = sum(shipIntegration_kr, dcdc_kr, receiver_kr, connectorTower_kr, powerCabinet_kr, gridConnection_kr, transformer_kr, cable_kr);
  const subtotal_kr = sum(battery_kr, excludingBattery_kr);
  // Nothing invested needs no percentages: 0 stays 0 even while they are unknown.
  const contingency_kr = subtotal_kr === 0 ? 0 : product(subtotal_kr, p.contingency_pct, 0.01);
  const total_kr = sum(subtotal_kr, contingency_kr);
  const grant_kr = total_kr === 0 ? 0 : product(total_kr, p.grant_pct, 0.01);
  return {
    battery_kr,
    shipIntegration_kr,
    dcdc_kr,
    receiver_kr,
    connectorTower_kr,
    powerCabinet_kr,
    gridConnection_kr,
    transformer_kr,
    cable_kr,
    excludingBattery_kr,
    subtotal_kr,
    contingency_kr,
    total_kr,
    grant_kr,
    net_kr: total_kr === null || grant_kr === null ? null : total_kr - grant_kr
  };
}

export interface Economy {
  /** Today's ferry: nothing invested, nothing saved. */
  isBaseline: boolean;
  /** Electric share of the year the figures are based on. */
  electricShare: number;
  /** What is missing. Every figure that depends on a missing input is null. */
  unknown: Missing[];
  investment: Investment;
  /** Estimates that need no price. */
  dieselAvoided_L: number;
  grid_MWh: number;
  co2Saved_t: number;
  dieselSaving_kr: Maybe;
  /** Generator maintenance avoided on the kWh no longer produced with diesel. */
  maintenanceSaving_kr: Maybe;
  electricity_kr: Maybe;
  /** The grid company's (NOE's) yearly power charge on the charger's kW + its yearly subscription. */
  gridPowerCharge_kr: Maybe;
  /** O&M: a percentage of battery + tower + power cabinet + transformer. */
  om_kr: Maybe;
  /** Battery cost ÷ battery life, set aside for the replacement. */
  batteryReserve_kr: Maybe;
  /** Savings − all yearly costs, before financing. */
  netYearlySaving_kr: Maybe;
  /** Net investment ÷ net yearly saving (Infinity when nothing is saved). */
  payback_years: Maybe;
  /** Annuity on the net investment. */
  loanPayment_kr: Maybe;
  /** Loan payment − net yearly saving: what it costs per year while the loan runs. */
  netYearlyCost_kr: Maybe;
  /** Net yearly cost ÷ cars per year. */
  perCar_kr: Maybe;
  /** Diesel price at which the net investment pays back within the loan period. */
  breakEvenDieselPrice_krPerL: Maybe;
}

/** The yearly figures that do not depend on the diesel price, and the litres that do. */
function yearly(p: Params, inv: Investment, share: number) {
  const dieselAvoided_L = p.baselineDiesel_L * share;
  const maintenanceSaving_kr = p.litresPerKWh > 0 ? product(dieselAvoided_L / p.litresPerKWh, p.gensetMaint_krPerKWh) : 0;
  const grid_MWh = (p.baselineEnergy_MWh * share) / (p.chargeEfficiency > 0 ? p.chargeEfficiency : 1);
  const electricity_kr = product(grid_MWh, 1000, p.elPrice_krPerKWh);
  const gridPowerCharge_kr = chargerUpgraded(p) ? sum(product(p.gridPowerCharge_krPerKW, p.charger_kW), p.gridSubscription_kr) : 0;
  const om_kr = product(p.om_pct, 0.01, sum(inv.battery_kr, inv.connectorTower_kr, inv.powerCabinet_kr, inv.transformer_kr));
  // No new battery, nothing to set aside, whatever the battery life.
  const batteryReserve_kr =
    inv.battery_kr === 0 ? 0 : inv.battery_kr === null || p.batteryLife_years === null ? null : p.batteryLife_years > 0 ? inv.battery_kr / p.batteryLife_years : 0;
  const costs = sum(electricity_kr, gridPowerCharge_kr, om_kr, batteryReserve_kr);
  return {
    dieselAvoided_L,
    maintenanceSaving_kr,
    grid_MWh,
    electricity_kr,
    gridPowerCharge_kr,
    om_kr,
    batteryReserve_kr,
    /** Net yearly saving without the diesel saving. */
    other_kr: maintenanceSaving_kr === null || costs === null ? null : maintenanceSaving_kr - costs
  };
}

const payback = (net_kr: number, saving_kr: number) => (saving_kr > 0 ? net_kr / saving_kr : Infinity);

/** The diesel price at which the net investment pays back within the loan period. */
function breakEven(p: Params, inv: Investment, y: ReturnType<typeof yearly>): Maybe {
  if (inv.net_kr === null || y.other_kr === null || p.loanYears === null) return null;
  return y.dieselAvoided_L > 0 && p.loanYears > 0 ? Math.max(0, (inv.net_kr / p.loanYears - y.other_kr) / y.dieselAvoided_L) : Infinity;
}

/**
 * Diesel a scenario burns in a year, on the economy's basis: today's ferry is the estimated 168,000 l, any
 * other scenario burns that × (1 − its electric share). The same basis as "diesel saved", so the two always add up.
 */
export function dieselPerYear_L(p: Params, e: Economy): number {
  return e.isBaseline ? p.baselineDiesel_L : p.baselineDiesel_L - e.dieselAvoided_L;
}

/** The business case of a scenario. `electricShare` defaults to the share of the simulated year. */
export function economy(p: Params, electricShare: number = simulateYear(p).electricShare): Economy {
  const inv = investment(p);
  if (!batteryUpgraded(p) && !chargerUpgraded(p))
    return {
      isBaseline: true,
      electricShare,
      unknown: [],
      investment: inv,
      dieselAvoided_L: 0,
      grid_MWh: 0,
      co2Saved_t: 0,
      dieselSaving_kr: 0,
      maintenanceSaving_kr: 0,
      electricity_kr: 0,
      gridPowerCharge_kr: 0,
      om_kr: 0,
      batteryReserve_kr: 0,
      netYearlySaving_kr: 0,
      payback_years: 0,
      loanPayment_kr: 0,
      netYearlyCost_kr: 0,
      perCar_kr: 0,
      breakEvenDieselPrice_krPerL: 0
    };

  const y = yearly(p, inv, electricShare);
  const dieselSaving_kr = product(y.dieselAvoided_L, p.dieselPrice_krPerL);
  const netYearlySaving_kr = sum(dieselSaving_kr, y.other_kr);
  const net_kr = inv.net_kr;
  const loanPayment_kr = net_kr === null || p.interest_pct === null || p.loanYears === null ? null : annuity(net_kr, p.interest_pct / 100, p.loanYears);
  const netYearlyCost_kr = loanPayment_kr === null || netYearlySaving_kr === null ? null : loanPayment_kr - netYearlySaving_kr;
  return {
    isBaseline: false,
    electricShare,
    unknown: missingInputs(p),
    investment: inv,
    dieselAvoided_L: y.dieselAvoided_L,
    grid_MWh: y.grid_MWh,
    co2Saved_t: (y.dieselAvoided_L * p.co2Diesel_kgPerL - y.grid_MWh * 1000 * p.co2Grid_kgPerKWh) / 1000,
    dieselSaving_kr,
    maintenanceSaving_kr: y.maintenanceSaving_kr,
    electricity_kr: y.electricity_kr,
    gridPowerCharge_kr: y.gridPowerCharge_kr,
    om_kr: y.om_kr,
    batteryReserve_kr: y.batteryReserve_kr,
    netYearlySaving_kr,
    payback_years: net_kr === null || netYearlySaving_kr === null ? null : payback(net_kr, netYearlySaving_kr),
    loanPayment_kr,
    netYearlyCost_kr,
    perCar_kr: netYearlyCost_kr === null ? null : p.carsPerYear > 0 ? netYearlyCost_kr / p.carsPerYear : 0,
    breakEvenDieselPrice_krPerL: breakEven(p, inv, y)
  };
}

export interface BreakEvenPoint {
  batteryPrice_eurPerKWh: number;
  /** The diesel price at which the net investment pays back within the loan period. */
  dieselPrice_krPerL: number;
}

/**
 * For each battery price, the diesel price that pays the investment back within the loan period. It substitutes each
 * battery price and ignores the battery and diesel prices in `p`, so it can be drawn once everything else has a source.
 * While anything else is missing (equipment, grid, running costs, loan terms) there is no curve: it returns no points.
 * Today (nothing invested) has no curve either.
 */
export function breakEvenCurve(
  p: Params,
  electricShare: number = simulateYear(p).electricShare,
  from_eurPerKWh = 300,
  to_eurPerKWh = 1000,
  step_eurPerKWh = 25
): BreakEvenPoint[] {
  if (!batteryUpgraded(p) && !chargerUpgraded(p)) return [];
  const points: BreakEvenPoint[] = [];
  const steps = Math.round((to_eurPerKWh - from_eurPerKWh) / step_eurPerKWh);
  for (let i = 0; i <= steps; i++) {
    const batteryPrice_eurPerKWh = from_eurPerKWh + i * step_eurPerKWh;
    const priced = { ...p, batteryPrice_eurPerKWh };
    const inv = investment(priced);
    const be = breakEven(priced, inv, yearly(priced, inv, electricShare));
    if (be === null) return [];
    points.push({ batteryPrice_eurPerKWh, dieselPrice_krPerL: be });
  }
  return points;
}

/** True when the break-even curve can be drawn: only the battery price and the diesel price may still be missing. */
export function breakEvenDrawable(p: Params): boolean {
  return missingInputs(p).every((m) => m === 'battery price' || m === 'diesel price');
}
