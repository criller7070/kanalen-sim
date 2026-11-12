/**
 * Yearly economy – mirrors the spreadsheet's "Business case" sheet. All amounts in kr, ex VAT.
 *
 * The baseline is today's ferry as measured onboard (168,000 l diesel and 704 MWh a year). A scenario
 * replaces the share of that energy it sails electric: diesel avoided = baseline litres × electric share,
 * grid energy = baseline MWh × electric share ÷ charging efficiency.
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

export interface Investment {
  // Ship side – only with a new battery
  battery_kr: number;
  shipIntegration_kr: number;
  // Charging side – only with a bigger charger
  dcdc_kr: number;
  receiver_kr: number;
  shoreCharger_kr: number;
  gridConnection_kr: number;
  transformer_kr: number;
  cable_kr: number;
  subtotal_kr: number;
  contingency_kr: number;
  total_kr: number;
  grant_kr: number;
  /** Total − grant: what has to be financed. */
  net_kr: number;
}

export function investment(p: Params): Investment {
  const ship = batteryUpgraded(p);
  const shore = chargerUpgraded(p);
  const battery_kr = ship ? p.batteryCapacity_kWh * (p.batteryPrice_eurPerKWh ?? 0) * p.eurToDkk : 0;
  const shipIntegration_kr = ship ? p.shipIntegration_mkr * 1e6 : 0;
  const dcdc_kr = shore ? p.dcdc_kW * p.dcdc_eurPerKW * p.eurToDkk : 0;
  const receiver_kr = shore ? p.receiver_mkr * 1e6 : 0;
  const shoreCharger_kr = shore ? p.shoreCharger_mkr * 1e6 : 0;
  const gridConnection_kr = shore ? p.gridConnection_krPerMVA * p.gridConnection_MVA : 0;
  const transformer_kr = shore ? p.transformer_mkr * 1e6 : 0;
  const cable_kr = shore ? p.cableLength_m * p.cable_krPerM : 0;
  const subtotal_kr = battery_kr + shipIntegration_kr + dcdc_kr + receiver_kr + shoreCharger_kr + gridConnection_kr + transformer_kr + cable_kr;
  const contingency_kr = (subtotal_kr * p.contingency_pct) / 100;
  const total_kr = subtotal_kr + contingency_kr;
  const grant_kr = (total_kr * p.grant_pct) / 100;
  return {
    battery_kr,
    shipIntegration_kr,
    dcdc_kr,
    receiver_kr,
    shoreCharger_kr,
    gridConnection_kr,
    transformer_kr,
    cable_kr,
    subtotal_kr,
    contingency_kr,
    total_kr,
    grant_kr,
    net_kr: total_kr - grant_kr
  };
}

export interface Economy {
  /** Today's ferry: nothing invested, nothing saved. */
  isBaseline: boolean;
  /** Electric share of the year the figures are based on. */
  electricShare: number;
  investment: Investment;
  dieselAvoided_L: number;
  dieselSaving_kr: number;
  /** Generator maintenance avoided on the kWh no longer produced with diesel. */
  maintenanceSaving_kr: number;
  grid_MWh: number;
  electricity_kr: number;
  /** N1 yearly power charge + subscription. */
  gridPowerCharge_kr: number;
  /** O&M: a percentage of battery + tower/charger + transformer. */
  om_kr: number;
  /** Battery cost ÷ battery life, set aside for the replacement. */
  batteryReserve_kr: number;
  /** Savings − all yearly costs, before financing. */
  netYearlySaving_kr: number;
  /** Net investment ÷ net yearly saving (Infinity when nothing is saved). */
  payback_years: number;
  /** Annuity on the net investment. */
  loanPayment_kr: number;
  /** Loan payment − net yearly saving: what it costs per year while the loan runs. */
  netYearlyCost_kr: number;
  /** Net yearly cost ÷ cars per year. */
  perCar_kr: number;
  co2Saved_t: number;
  /** Diesel price at which the net investment pays back within the loan period. */
  breakEvenDieselPrice_krPerL: number;
}

/** The yearly figures that do not depend on the diesel price, and the litres that do. */
function yearly(p: Params, inv: Investment, share: number) {
  const dieselAvoided_L = p.baselineDiesel_L * share;
  const maintenanceSaving_kr = p.litresPerKWh > 0 ? (dieselAvoided_L / p.litresPerKWh) * p.gensetMaint_krPerKWh : 0;
  const grid_MWh = (p.baselineEnergy_MWh * share) / (p.chargeEfficiency > 0 ? p.chargeEfficiency : 1);
  const electricity_kr = grid_MWh * 1000 * p.elPrice_krPerKWh;
  const gridPowerCharge_kr = chargerUpgraded(p) ? p.gridPowerCharge_krPerKW * p.charger_kW + p.gridSubscription_kr : 0;
  const om_kr = (p.om_pct / 100) * (inv.battery_kr + inv.shoreCharger_kr + inv.transformer_kr);
  const batteryReserve_kr = p.batteryLife_years > 0 ? inv.battery_kr / p.batteryLife_years : 0;
  return {
    dieselAvoided_L,
    maintenanceSaving_kr,
    grid_MWh,
    electricity_kr,
    gridPowerCharge_kr,
    om_kr,
    batteryReserve_kr,
    /** Net yearly saving without the diesel saving. */
    other_kr: maintenanceSaving_kr - electricity_kr - gridPowerCharge_kr - om_kr - batteryReserve_kr
  };
}

const payback = (net_kr: number, saving_kr: number) => (saving_kr > 0 ? net_kr / saving_kr : Infinity);

/** The business case of a scenario. `electricShare` defaults to the share of the simulated year. */
export function economy(p: Params, electricShare: number = simulateYear(p).electricShare): Economy {
  const inv = investment(p);
  if (!batteryUpgraded(p) && !chargerUpgraded(p))
    return {
      isBaseline: true,
      electricShare,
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
  const dieselSaving_kr = y.dieselAvoided_L * (p.dieselPrice_krPerL ?? 0);
  const netYearlySaving_kr = dieselSaving_kr + y.other_kr;
  const loanPayment_kr = annuity(inv.net_kr, p.interest_pct / 100, p.loanYears);
  const netYearlyCost_kr = loanPayment_kr - netYearlySaving_kr;
  return {
    isBaseline: false,
    electricShare,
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
    payback_years: payback(inv.net_kr, netYearlySaving_kr),
    loanPayment_kr,
    netYearlyCost_kr,
    perCar_kr: p.carsPerYear > 0 ? netYearlyCost_kr / p.carsPerYear : 0,
    co2Saved_t: (y.dieselAvoided_L * p.co2Diesel_kgPerL - y.grid_MWh * 1000 * p.co2Grid_kgPerKWh) / 1000,
    breakEvenDieselPrice_krPerL:
      y.dieselAvoided_L > 0 && p.loanYears > 0 ? Math.max(0, (inv.net_kr / p.loanYears - y.other_kr) / y.dieselAvoided_L) : Infinity
  };
}

export interface SensitivityPoint {
  dieselPrice_krPerL: number;
  /** Infinity where the scenario saves nothing. */
  payback_years: number;
}

/** Simple payback against the diesel price, for the sensitivity chart. */
export function paybackVsDieselPrice(
  p: Params,
  electricShare: number = simulateYear(p).electricShare,
  from_krPerL = 6,
  to_krPerL = 14,
  step_krPerL = 0.5
): SensitivityPoint[] {
  const inv = investment(p);
  const y = yearly(p, inv, electricShare);
  const points: SensitivityPoint[] = [];
  const steps = Math.round((to_krPerL - from_krPerL) / step_krPerL);
  for (let i = 0; i <= steps; i++) {
    const dieselPrice_krPerL = Math.round((from_krPerL + i * step_krPerL) * 100) / 100;
    points.push({ dieselPrice_krPerL, payback_years: payback(inv.net_kr, y.dieselAvoided_L * dieselPrice_krPerL + y.other_kr) });
  }
  return points;
}
