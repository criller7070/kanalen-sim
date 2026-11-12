import { describe, expect, it } from 'vitest';
import { applyScenario, DEFAULTS, TODAY, type Params } from './defaults';
import { V2_840 } from './fixtures';
import { annuity, economy, investment, paybackVsDieselPrice } from './economy';

const today = applyScenario(DEFAULTS, 'today');
const solution840 = V2_840;

/** The yearly figures below are worked out by hand for an electric share of exactly 97.16 %. */
const SHARE = 0.9716;

// rewritten in Task 3
describe.skip('investment (the spreadsheet\'s "Business case")', () => {
  it('630 kWh: every line of the investment', () => {
    const inv = investment(DEFAULTS);
    expect(inv.battery_kr).toBeCloseTo(3_289_860, 2); // 630 kWh × €700 × 7.46
    expect(inv.dcdc_kr).toBeCloseTo(783_300, 2); // 1000 kW × €105 × 7.46
    expect(inv.shipIntegration_kr).toBe(5_000_000);
    expect(inv.receiver_kr).toBe(500_000);
    expect(inv.shoreCharger_kr).toBe(5_000_000);
    expect(inv.gridConnection_kr).toBeCloseTo(1_375_500, 2); // 1,310,000 kr/MVA × 1.05 MVA
    expect(inv.transformer_kr).toBe(600_000);
    expect(inv.cable_kr).toBe(225_000); // 500 m × 450 kr/m
    expect(inv.subtotal_kr).toBeCloseTo(16_773_660, 2);
  });

  it('adds 15 % contingency and takes off the 25 % grant: 19.29 mio. kr in total, 14.47 to finance', () => {
    const inv = investment(DEFAULTS);
    expect(inv.contingency_kr).toBeCloseTo(2_516_049, 2);
    expect(inv.total_kr).toBeCloseTo(19_289_709, 2);
    expect(inv.grant_kr).toBeCloseTo(4_822_427.25, 2);
    expect(inv.net_kr).toBeCloseTo(14_467_281.75, 2);
  });

  it('840 kWh only changes the battery line', () => {
    const inv = investment(solution840);
    expect(inv.battery_kr).toBeCloseTo(840 * 700 * 7.46, 2);
    expect(inv.total_kr).toBeCloseTo((16_773_660 - 3_289_860 + 4_386_480) * 1.15, 2);
  });

  it("today's ferry needs no investment", () => {
    const inv = investment(today);
    expect(inv.total_kr).toBe(0);
    expect(inv.net_kr).toBe(0);
  });

  it('a new battery without a new charger only pays for the ship side', () => {
    const batteryOnly: Params = { ...DEFAULTS, charger_kW: TODAY.charger_kW, daytimeCharging: false };
    const inv = investment(batteryOnly);
    expect(inv.shoreCharger_kr).toBe(0);
    expect(inv.gridConnection_kr).toBe(0);
    expect(inv.total_kr).toBeCloseTo((3_289_860 + 5_000_000) * 1.15, 2);
  });

  it("a new charger with today's battery only pays for the charging side", () => {
    const chargerOnly: Params = { ...today, charger_kW: 1000, daytimeCharging: true };
    const inv = investment(chargerOnly);
    expect(inv.battery_kr).toBe(0);
    expect(inv.shipIntegration_kr).toBe(0);
    expect(inv.total_kr).toBeCloseTo((783_300 + 500_000 + 5_000_000 + 1_375_500 + 600_000 + 225_000) * 1.15, 2);
  });
});

// rewritten in Task 3
describe.skip('yearly business case', () => {
  const e = economy(DEFAULTS, SHARE);

  it('diesel avoided = 168,000 l × electric share', () => {
    expect(e.dieselAvoided_L).toBeCloseTo(163_228.8, 1);
    expect(e.dieselSaving_kr).toBeCloseTo(1_305_830.4, 1);
  });

  it('generator maintenance is saved on the kWh no longer made with diesel', () => {
    expect(e.maintenanceSaving_kr).toBeCloseTo(127_026.3, 0); // 163,228.8 l ÷ 0.257 l/kWh × 0.20 kr
  });

  it('grid energy = 704 MWh × share ÷ 0.92, at 1.05 kr/kWh', () => {
    expect(e.grid_MWh).toBeCloseTo(743.485, 2);
    expect(e.electricity_kr).toBeCloseTo(780_659.5, 0);
  });

  it('fixed yearly costs: N1 power charge, 1 % O&M and the battery reserve over 12 years', () => {
    expect(e.gridPowerCharge_kr).toBeCloseTo(26_160, 6); // 24.46 kr/kW × 1000 kW + 1,700 kr
    expect(e.om_kr).toBeCloseTo(88_898.6, 1); // 1 % of battery + tower/charger + transformer
    expect(e.batteryReserve_kr).toBeCloseTo(274_155, 1);
  });

  it('net yearly saving ≈ 263,000 kr → simple payback 55 years', () => {
    expect(e.netYearlySaving_kr).toBeCloseTo(262_983.6, 0);
    expect(e.payback_years).toBeCloseTo(55.01, 1);
  });

  it('during the loan (3 %, 15 years) it costs ≈ 0.95 mio. kr a year ≈ 16 kr per car crossing', () => {
    expect(e.loanPayment_kr).toBeCloseTo(1_211_874.7, 0);
    expect(e.netYearlyCost_kr).toBeCloseTo(948_891.1, 0);
    expect(e.perCar_kr).toBeCloseTo(15.81, 2);
  });

  it('CO₂ saved ≈ 363 t a year: diesel no longer burnt minus the grid power', () => {
    expect(e.co2Saved_t).toBeCloseTo(363.1, 1);
  });

  it('the investment pays back within the 15-year loan once diesel costs ≈ 12.30 kr/l', () => {
    expect(e.breakEvenDieselPrice_krPerL).toBeCloseTo(12.298, 2);
    const atBreakEven = economy({ ...DEFAULTS, dieselPrice_krPerL: e.breakEvenDieselPrice_krPerL }, SHARE);
    expect(atBreakEven.payback_years).toBeCloseTo(15, 6);
  });

  it('840 kWh spreads its bigger battery over 14 years', () => {
    expect(economy(solution840, SHARE).batteryReserve_kr).toBeCloseTo(4_386_480 / 14, 1);
  });

  it('uses the electric share of the simulated year when none is given', () => {
    const simulated = economy(DEFAULTS);
    expect(simulated.electricShare).toBeGreaterThan(0.965);
    expect(simulated.electricShare).toBeLessThan(0.978);
    expect(simulated.dieselAvoided_L).toBeCloseTo(168_000 * simulated.electricShare, 6);
  });

  it("today's ferry is the baseline: no investment, no saving, no cost", () => {
    const base = economy(today);
    expect(base.isBaseline).toBe(true);
    expect(base.dieselAvoided_L).toBe(0);
    expect(base.netYearlySaving_kr).toBe(0);
    expect(base.netYearlyCost_kr).toBe(0);
    expect(base.co2Saved_t).toBe(0);
    expect(economy(DEFAULTS, SHARE).isBaseline).toBe(false);
  });
});

// rewritten in Task 3
describe.skip('sensitivity', () => {
  it('payback against the diesel price: never at 6 kr/l, 55 years at 8, 11.6 years at 14', () => {
    const points = paybackVsDieselPrice(DEFAULTS, SHARE);
    expect(points[0].dieselPrice_krPerL).toBe(6);
    expect(points.at(-1)!.dieselPrice_krPerL).toBe(14);
    const at = (price: number) => points.find((x) => x.dieselPrice_krPerL === price)!.payback_years;
    expect(at(6)).toBe(Infinity);
    expect(at(8)).toBeCloseTo(55.01, 1);
    expect(at(14)).toBeCloseTo(11.645, 2);
  });
});

// rewritten in Task 3
describe.skip('annuity', () => {
  it('matches the textbook formula and handles a 0 % loan', () => {
    expect(annuity(1_000_000, 0.03, 15)).toBeCloseTo(83_766.58, 1);
    expect(annuity(1_500, 0, 15)).toBe(100);
  });
});
