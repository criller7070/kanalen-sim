/**
 * Yearly economy – mirrors the spreadsheet's "Business case" sheet. All amounts in kr, ex VAT.
 *
 * The baseline is today's ferry as measured onboard (168,000 l diesel and 704 MWh a year). A scenario
 * replaces the share of that energy it sails electric: diesel avoided = baseline litres × electric share,
 * grid energy = baseline MWh × electric share ÷ charging efficiency.
 *
 * The battery price and the diesel price are unknown (`null` in defaults.ts). A null price makes every figure
 * that depends on it `null`, never a placeholder number; `Economy.unknown` names what is missing.
 */
import { TODAY, type Params } from './defaults';
import { simulateYear } from './year';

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

/** Applies `f` to a known value; an unknown value stays unknown. */
const orNull = (n: number | null, f: (n: number) => number): number | null => (n === null ? null : f(n));

export interface Investment {
  // Ship side – only with a new battery
  /** null while the battery price is unknown. */
  battery_kr: number | null;
  shipIntegration_kr: number;
  // Charging side – only with a bigger charger
  dcdc_kr: number;
  receiver_kr: number;
  shoreCharger_kr: number;
  gridConnection_kr: number;
  transformer_kr: number;
  cable_kr: number;
  /** Every line except the battery, before contingency: what is known without the battery price. */
  excludingBattery_kr: number;
  /** The totals below are null while the battery price is unknown. */
  subtotal_kr: number | null;
  contingency_kr: number | null;
  total_kr: number | null;
  grant_kr: number | null;
  /** Total − grant: what has to be financed. */
  net_kr: number | null;
}

export function investment(p: Params): Investment {
  const ship = batteryUpgraded(p);
  const shore = chargerUpgraded(p);
  const battery_kr = ship ? orNull(p.batteryPrice_eurPerKWh, (price) => p.batteryCapacity_kWh * price * p.eurToDkk) : 0;
  const shipIntegration_kr = ship ? p.shipIntegration_mkr * 1e6 : 0;
  const dcdc_kr = shore ? p.dcdc_kW * p.dcdc_eurPerKW * p.eurToDkk : 0;
  const receiver_kr = shore ? p.receiver_mkr * 1e6 : 0;
  const shoreCharger_kr = shore ? p.shoreCharger_mkr * 1e6 : 0;
  const gridConnection_kr = shore ? p.gridConnection_krPerMVA * p.gridConnection_MVA : 0;
  const transformer_kr = shore ? p.transformer_mkr * 1e6 : 0;
  const cable_kr = shore ? p.cableLength_m * p.cable_krPerM : 0;
  const excludingBattery_kr = shipIntegration_kr + dcdc_kr + receiver_kr + shoreCharger_kr + gridConnection_kr + transformer_kr + cable_kr;
  const subtotal_kr = orNull(battery_kr, (b) => b + excludingBattery_kr);
  const contingency_kr = orNull(subtotal_kr, (t) => (t * p.contingency_pct) / 100);
  const total_kr = subtotal_kr === null || contingency_kr === null ? null : subtotal_kr + contingency_kr;
  const grant_kr = orNull(total_kr, (t) => (t * p.grant_pct) / 100);
  return {
    battery_kr,
    shipIntegration_kr,
    dcdc_kr,
    receiver_kr,
    shoreCharger_kr,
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
  /** Which prices are missing. Every figure that depends on one of them is null. */
  unknown: ('battery price' | 'diesel price')[];
  investment: Investment;
  dieselAvoided_L: number;
  /** null while the diesel price is unknown. */
  dieselSaving_kr: number | null;
  /** Generator maintenance avoided on the kWh no longer produced with diesel. */
  maintenanceSaving_kr: number;
  grid_MWh: number;
  electricity_kr: number;
  /** N1 yearly power charge + subscription. */
  gridPowerCharge_kr: number;
  /** O&M: a percentage of battery + tower/charger + transformer. null while the battery price is unknown. */
  om_kr: number | null;
  /** Battery cost ÷ battery life, set aside for the replacement. null while the battery price is unknown. */
  batteryReserve_kr: number | null;
  /** Savings − all yearly costs, before financing. null while either price is unknown. */
  netYearlySaving_kr: number | null;
  /** Net investment ÷ net yearly saving (Infinity when nothing is saved). null while either price is unknown. */
  payback_years: number | null;
  /** Annuity on the net investment. null while either price is unknown. */
  loanPayment_kr: number | null;
  /** Loan payment − net yearly saving: what it costs per year while the loan runs. null while either price is unknown. */
  netYearlyCost_kr: number | null;
  /** Net yearly cost ÷ cars per year. null while either price is unknown. */
  perCar_kr: number | null;
  co2Saved_t: number;
  /** Diesel price at which the net investment pays back within the loan period. null while the battery price is unknown. */
  breakEvenDieselPrice_krPerL: number | null;
}

/** The yearly figures that do not depend on the diesel price, and the litres that do. */
function yearly(p: Params, inv: Investment, share: number) {
  const dieselAvoided_L = p.baselineDiesel_L * share;
  const maintenanceSaving_kr = p.litresPerKWh > 0 ? (dieselAvoided_L / p.litresPerKWh) * p.gensetMaint_krPerKWh : 0;
  const grid_MWh = (p.baselineEnergy_MWh * share) / (p.chargeEfficiency > 0 ? p.chargeEfficiency : 1);
  const electricity_kr = grid_MWh * 1000 * p.elPrice_krPerKWh;
  const gridPowerCharge_kr = chargerUpgraded(p) ? p.gridPowerCharge_krPerKW * p.charger_kW + p.gridSubscription_kr : 0;
  const om_kr = orNull(inv.battery_kr, (b) => (p.om_pct / 100) * (b + inv.shoreCharger_kr + inv.transformer_kr));
  const batteryReserve_kr = orNull(inv.battery_kr, (b) => (p.batteryLife_years > 0 ? b / p.batteryLife_years : 0));
  return {
    dieselAvoided_L,
    maintenanceSaving_kr,
    grid_MWh,
    electricity_kr,
    gridPowerCharge_kr,
    om_kr,
    batteryReserve_kr,
    /** Net yearly saving without the diesel saving. null while the battery price is unknown. */
    other_kr:
      om_kr === null || batteryReserve_kr === null ? null : maintenanceSaving_kr - electricity_kr - gridPowerCharge_kr - om_kr - batteryReserve_kr
  };
}

const payback = (net_kr: number, saving_kr: number) => (saving_kr > 0 ? net_kr / saving_kr : Infinity);

/** The diesel price at which the net investment pays back within the loan period. */
function breakEven(p: Params, inv: Investment, y: ReturnType<typeof yearly>): number | null {
  if (inv.net_kr === null || y.other_kr === null) return null;
  return y.dieselAvoided_L > 0 && p.loanYears > 0 ? Math.max(0, (inv.net_kr / p.loanYears - y.other_kr) / y.dieselAvoided_L) : Infinity;
}

/**
 * Diesel a scenario burns in a year, on the economy's measured basis: today's ferry is the measured 168,000 l, any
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
      dieselSaving_kr: 0,
      maintenanceSaving_kr: 0,
      grid_MWh: 0,
      electricity_kr: 0,
      gridPowerCharge_kr: 0,
      om_kr: 0,
      batteryReserve_kr: 0,
      netYearlySaving_kr: 0,
      payback_years: 0,
      loanPayment_kr: 0,
      netYearlyCost_kr: 0,
      perCar_kr: 0,
      co2Saved_t: 0,
      breakEvenDieselPrice_krPerL: 0
    };

  const y = yearly(p, inv, electricShare);
  const unknown: Economy['unknown'] = [];
  if (inv.net_kr === null) unknown.push('battery price');
  if (p.dieselPrice_krPerL === null) unknown.push('diesel price');

  const dieselSaving_kr = orNull(p.dieselPrice_krPerL, (price) => y.dieselAvoided_L * price);
  const netYearlySaving_kr = dieselSaving_kr === null || y.other_kr === null ? null : dieselSaving_kr + y.other_kr;
  const net_kr = netYearlySaving_kr === null ? null : inv.net_kr;
  const loanPayment_kr = orNull(net_kr, (net) => annuity(net, p.interest_pct / 100, p.loanYears));
  const netYearlyCost_kr = loanPayment_kr === null || netYearlySaving_kr === null ? null : loanPayment_kr - netYearlySaving_kr;
  return {
    isBaseline: false,
    electricShare,
    unknown,
    investment: inv,
    dieselAvoided_L: y.dieselAvoided_L,
    dieselSaving_kr,
    maintenanceSaving_kr: y.maintenanceSaving_kr,
    grid_MWh: y.grid_MWh,
    electricity_kr: y.electricity_kr,
    gridPowerCharge_kr: y.gridPowerCharge_kr,
    om_kr: y.om_kr,
    batteryReserve_kr: y.batteryReserve_kr,
    netYearlySaving_kr,
    payback_years: net_kr === null || netYearlySaving_kr === null ? null : payback(net_kr, netYearlySaving_kr),
    loanPayment_kr,
    netYearlyCost_kr,
    perCar_kr: netYearlyCost_kr === null ? null : p.carsPerYear > 0 ? netYearlyCost_kr / p.carsPerYear : 0,
    co2Saved_t: (y.dieselAvoided_L * p.co2Diesel_kgPerL - y.grid_MWh * 1000 * p.co2Grid_kgPerKWh) / 1000,
    breakEvenDieselPrice_krPerL: breakEven(p, inv, y)
  };
}

export interface BreakEvenPoint {
  batteryPrice_eurPerKWh: number;
  /** The diesel price at which the net investment pays back within the loan period. */
  dieselPrice_krPerL: number;
}

/**
 * For each battery price, the diesel price that pays the investment back within the loan period. Lemvig sees which
 * price combinations would make it pay without the tool knowing either price, so the prices in `p` are ignored.
 * Today (nothing invested) has no curve.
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
    points.push({ batteryPrice_eurPerKWh, dieselPrice_krPerL: breakEven(priced, inv, yearly(priced, inv, electricShare))! });
  }
  return points;
}
