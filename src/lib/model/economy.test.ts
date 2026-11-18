import { describe, expect, it } from 'vitest';
import { applyScenario, DEFAULTS, TODAY, withModules, type Params } from './defaults';
import { annuity, breakEvenCurve, breakEvenDrawable, dieselPerYear_L, economy, investment, missingInputs } from './economy';
import { V2 } from './fixtures';
import { simulateYear } from './year';

const share = simulateYear(DEFAULTS).electricShare;
const today = applyScenario(DEFAULTS, 'today');
/** The yearly figures below are worked out by hand for an electric share of exactly 97.16 %. */
const SHARE = 0.9716;
/**
 * Regression only: v2's spreadsheet numbers (the frozen V2 fixture) plus its placeholder prices, set explicitly so the
 * arithmetic can be checked against v2's spreadsheet. None of them has a source; they are never a default and never shown.
 */
const V2_PRICED: Params = { ...V2, batteryPrice_eurPerKWh: 700, dieselPrice_krPerL: 8 };

describe('economy with the defaults: no price has a source yet', () => {
  it('names everything that is missing, for the default scenario', () => {
    expect(economy(DEFAULTS, share).unknown).toEqual([
      'battery price',
      'equipment prices',
      'grid connection',
      'contingency and grant',
      'diesel price',
      'electricity price',
      'grid charges',
      'running costs',
      'battery life',
      'loan terms'
    ]);
  });

  it('so every kroner figure is null, never a number', () => {
    const e = economy(DEFAULTS, share);
    // Every line is null except the tower, the group's labelled estimate.
    for (const [k, v] of Object.entries(e.investment)) if (k !== 'connectorTower_kr') expect(v, k).toBeNull();
    for (const k of [
      'dieselSaving_kr',
      'maintenanceSaving_kr',
      'electricity_kr',
      'gridPowerCharge_kr',
      'om_kr',
      'batteryReserve_kr',
      'netYearlySaving_kr',
      'payback_years',
      'loanPayment_kr',
      'netYearlyCost_kr',
      'perCar_kr',
      'breakEvenDieselPrice_krPerL'
    ] as const)
      expect(e[k], k).toBeNull();
  });

  it('what needs no price still shows: diesel saved, grid energy and CO₂', () => {
    const e = economy(DEFAULTS, share);
    expect(e.dieselAvoided_L).toBeGreaterThan(166_000);
    expect(e.dieselAvoided_L).toBeLessThan(168_000);
    expect(e.grid_MWh).toBeCloseTo((704 * share) / 0.92, 6);
    expect(e.co2Saved_t).toBeCloseTo((e.dieselAvoided_L * 0.267 * 9.87 - e.grid_MWh * 1000 * 0.0693) / 1000, 6);
  });

  it('a charger alone never needs the battery price or the battery life', () => {
    const chargerOnly: Params = { ...today, charger_kW: 1000, daytimeCharging: true };
    expect(missingInputs(chargerOnly)).not.toContain('battery price');
    expect(missingInputs(chargerOnly)).not.toContain('battery life');
    expect(investment(chargerOnly).battery_kr).toBe(0);
    expect(economy(chargerOnly, 0.5).batteryReserve_kr).toBe(0);
  });

  it("the ZPP800 tower is the group's estimate, 6 × Zinus's ZPP500MCS quote; the power cabinet behind it is unknown", () => {
    const inv = investment(DEFAULTS);
    expect(inv.connectorTower_kr).toBeCloseTo(6 * 1.2e6, 6);
    expect(inv.powerCabinet_kr).toBeNull();
    expect(inv.excludingBattery_kr).toBeNull();
  });

  it('Today needs nothing: it invests nothing', () => {
    expect(missingInputs(today)).toEqual([]);
  });
});

describe("the arithmetic, on v2's spreadsheet numbers (regression only)", () => {
  it('every line of the investment', () => {
    const inv = investment(V2_PRICED);
    expect(inv.battery_kr).toBeCloseTo(3_289_860, 2); // 630 kWh × €700 × 7.46
    expect(inv.dcdc_kr).toBeCloseTo(783_300, 2); // 1000 kW × €105 × 7.46
    expect(inv.shipIntegration_kr).toBe(5_000_000);
    expect(inv.receiver_kr).toBe(500_000);
    expect(inv.connectorTower_kr).toBe(5_000_000); // v2's tower and charger together
    expect(inv.powerCabinet_kr).toBe(0);
    expect(inv.gridConnection_kr).toBeCloseTo(1_375_500, 2); // 1,310,000 kr/MVA × 1.05 MVA
    expect(inv.transformer_kr).toBe(600_000);
    expect(inv.cable_kr).toBe(225_000); // 500 m × 450 kr/m
    expect(inv.excludingBattery_kr).toBeCloseTo(13_483_800, 2);
    expect(inv.subtotal_kr).toBeCloseTo(16_773_660, 2);
  });

  it('15 % contingency and a 25 % grant: 19.29 mio. kr in total, 14.47 to finance', () => {
    const inv = investment(V2_PRICED);
    expect(inv.contingency_kr).toBeCloseTo(2_516_049, 2);
    expect(inv.total_kr).toBeCloseTo(19_289_709, 2);
    expect(inv.grant_kr).toBeCloseTo(4_822_427.25, 2);
    expect(inv.net_kr).toBeCloseTo(14_467_281.75, 2);
    expect(economy(V2_PRICED, SHARE).unknown).toEqual([]);
  });

  it('the yearly figures at 97.16 % on battery', () => {
    const e = economy(V2_PRICED, SHARE);
    expect(e.dieselAvoided_L).toBeCloseTo(163_228.8, 1);
    expect(e.dieselSaving_kr).toBeCloseTo(1_305_830.4, 1);
    expect(e.maintenanceSaving_kr).toBeCloseTo(127_026.3, 0); // 163,228.8 l ÷ 0.257 l/kWh × 0.20 kr
    expect(e.grid_MWh).toBeCloseTo(743.485, 2);
    expect(e.electricity_kr).toBeCloseTo(780_659.5, 0);
    expect(e.gridPowerCharge_kr).toBeCloseTo(26_160, 6); // 24.46 kr/kW × 1000 kW + 1,700 kr
    expect(e.om_kr).toBeCloseTo(88_898.6, 1); // 1 % of battery + tower/charger + transformer
    expect(e.batteryReserve_kr).toBeCloseTo(274_155, 1);
  });

  it('every derived figure is a finite number once nothing is missing', () => {
    const e = economy(V2_PRICED, share);
    for (const k of ['dieselSaving_kr', 'om_kr', 'batteryReserve_kr', 'netYearlySaving_kr', 'payback_years', 'loanPayment_kr', 'netYearlyCost_kr', 'perCar_kr', 'breakEvenDieselPrice_krPerL'] as const)
      expect(Number.isFinite(e[k]!), k).toBe(true);
    expect(e.payback_years).toBeGreaterThan(40);
    expect(e.payback_years).toBeLessThan(70);
  });

  it('paying the break-even diesel price pays the investment back in exactly the loan period', () => {
    const be = economy({ ...V2, batteryPrice_eurPerKWh: 700 }, share).breakEvenDieselPrice_krPerL!;
    expect(economy({ ...V2_PRICED, dieselPrice_krPerL: be }, share).payback_years).toBeCloseTo(V2.loanYears!, 6);
  });

  it('one missing input makes only what depends on it unknown', () => {
    const noOm = economy({ ...V2_PRICED, om_pct: null }, share);
    expect(noOm.unknown).toEqual(['running costs']);
    expect(noOm.om_kr).toBeNull();
    expect(noOm.netYearlySaving_kr).toBeNull();
    expect(noOm.investment.total_kr).not.toBeNull();

    const noGrant = economy({ ...V2_PRICED, grant_pct: null }, share);
    expect(noGrant.unknown).toEqual(['contingency and grant']);
    expect(noGrant.investment.net_kr).toBeNull();
    expect(noGrant.payback_years).toBeNull();
    expect(noGrant.om_kr).not.toBeNull();

    const noLoan = economy({ ...V2_PRICED, interest_pct: null }, share);
    expect(noLoan.loanPayment_kr).toBeNull();
    expect(noLoan.payback_years).not.toBeNull();
  });

  it('the battery line is capacity × price × exchange rate, and only the battery line moves with the module count', () => {
    const a = investment({ ...withModules(V2, 80), batteryPrice_eurPerKWh: 500 });
    const b = investment({ ...withModules(V2, 120), batteryPrice_eurPerKWh: 500 });
    expect(a.battery_kr).toBeCloseTo(80 * 6.56 * 500 * V2.eurToDkk, 2);
    expect(b.excludingBattery_kr).toBe(a.excludingBattery_kr);
    expect(b.battery_kr! - a.battery_kr!).toBeCloseTo(40 * 6.56 * 500 * V2.eurToDkk, 2);
  });

  it('a charger-only scenario pays only for the charging side', () => {
    const inv = investment({ ...applyScenario(V2, 'today'), charger_kW: 1000, daytimeCharging: true });
    expect(inv.battery_kr).toBe(0);
    expect(inv.shipIntegration_kr).toBe(0);
    expect(inv.total_kr).toBeCloseTo((783_300 + 500_000 + 5_000_000 + 1_375_500 + 600_000 + 225_000) * 1.15, 2);
  });
});

describe('break-even curve', () => {
  it('cannot be drawn while anything but the battery and diesel prices is missing', () => {
    expect(breakEvenDrawable(DEFAULTS)).toBe(false);
    expect(breakEvenCurve(DEFAULTS, share)).toEqual([]);
  });

  it("on v2's numbers: 300–1000 €/kWh in 25 € steps, diesel price rising with battery price", () => {
    expect(breakEvenDrawable(V2)).toBe(true);
    const c = breakEvenCurve(V2, share);
    expect(c).toHaveLength(29);
    expect(c[0].batteryPrice_eurPerKWh).toBe(300);
    expect(c.at(-1)!.batteryPrice_eurPerKWh).toBe(1000);
    for (let i = 1; i < c.length; i++) expect(c[i].dieselPrice_krPerL).toBeGreaterThan(c[i - 1].dieselPrice_krPerL);
  });

  it('agrees with the economy at the same battery price', () => {
    const at700 = breakEvenCurve(V2, share).find((x) => x.batteryPrice_eurPerKWh === 700)!;
    expect(at700.dieselPrice_krPerL).toBeCloseTo(economy({ ...V2, batteryPrice_eurPerKWh: 700 }, share).breakEvenDieselPrice_krPerL!, 9);
  });

  it('does not depend on the battery and diesel prices set in the scenario', () => {
    expect(breakEvenCurve(V2_PRICED, share)).toEqual(breakEvenCurve(V2, share));
  });

  it('has no points for Today, which invests nothing', () => {
    expect(breakEvenCurve(today)).toEqual([]);
  });
});

describe('baseline and loan', () => {
  it('Today is the baseline: nothing invested, nothing unknown', () => {
    const e = economy(today);
    expect(e.isBaseline).toBe(true);
    expect(e.unknown).toEqual([]);
    expect(e.investment.total_kr).toBe(0);
    expect(e.netYearlyCost_kr).toBe(0);
    expect(economy(DEFAULTS, share).isBaseline).toBe(false);
  });

  it('the electric share defaults to the simulated year', () => {
    const e = economy(DEFAULTS);
    expect(e.electricShare).toBe(share);
    expect(e.dieselAvoided_L).toBeCloseTo(DEFAULTS.baselineDiesel_L * share, 6);
  });

  it("Today's own charger (39 kW) is not an upgrade", () => {
    expect(TODAY.charger_kW).toBe(39);
    expect(investment(today).excludingBattery_kr).toBe(0);
  });

  it('the annuity matches the textbook formula and handles a 0 % loan', () => {
    expect(annuity(1_000_000, 0.03, 15)).toBeCloseTo(83_766.58, 1);
    expect(annuity(1_500, 0, 15)).toBe(100);
  });
});

describe("diesel per year on the economy's basis", () => {
  it("today's ferry burns the estimated 168,000 l whatever its simulated year says", () => {
    expect(dieselPerYear_L(today, economy(today, 0.06))).toBe(168_000);
  });

  it('any other scenario burns 168,000 l × (1 − its electric share), the complement of "diesel saved"', () => {
    const e = economy(DEFAULTS, 0.75);
    expect(dieselPerYear_L(DEFAULTS, e)).toBeCloseTo(42_000, 6);
    expect(dieselPerYear_L(DEFAULTS, e) + e.dieselAvoided_L).toBeCloseTo(168_000, 6);
  });
});
