import { describe, expect, it } from 'vitest';
import { applyScenario, DEFAULTS, TODAY, withModules, type Params } from './defaults';
import { annuity, breakEvenCurve, dieselPerYear_L, economy, investment } from './economy';
import { simulateYear } from './year';

const share = simulateYear(DEFAULTS).electricShare;
const today = applyScenario(DEFAULTS, 'today');
/**
 * Regression only (spec §9, test 8): v2's placeholder prices, set explicitly so the arithmetic can be checked
 * against v2's spreadsheet. They are never a default and never shown.
 */
const V2_PRICES: Params = { ...DEFAULTS, batteryPrice_eurPerKWh: 700, dieselPrice_krPerL: 8 };

describe('economy with unknown prices', () => {
  it('unknown prices give null, never a number', () => {
    const e = economy(DEFAULTS, share);
    expect(e.unknown).toEqual(['battery price', 'diesel price']);
    for (const k of ['payback_years', 'netYearlySaving_kr', 'perCar_kr', 'dieselSaving_kr', 'loanPayment_kr'] as const) expect(e[k]).toBeNull();
    expect(e.investment.total_kr).toBeNull();
    expect(e.investment.battery_kr).toBeNull();
  });

  it('what is known still shows: 13.48 M kr excluding the battery, 167,000 l diesel saved', () => {
    const e = economy(DEFAULTS, share);
    expect(e.investment.excludingBattery_kr).toBeCloseTo(13_483_800, -3);
    expect(e.dieselAvoided_L).toBeGreaterThan(166_000);
    expect(e.dieselAvoided_L).toBeLessThan(168_000);
    expect(Number.isFinite(e.co2Saved_t)).toBe(true);
  });

  it('every field that needs the battery price or the diesel price is null while it is unknown', () => {
    const batteryKnown = economy({ ...DEFAULTS, batteryPrice_eurPerKWh: 700 }, share);
    expect(batteryKnown.unknown).toEqual(['diesel price']);
    expect(batteryKnown.investment.total_kr).not.toBeNull();
    expect(batteryKnown.om_kr).not.toBeNull();
    expect(batteryKnown.batteryReserve_kr).not.toBeNull();
    expect(batteryKnown.breakEvenDieselPrice_krPerL).not.toBeNull();
    expect(batteryKnown.dieselSaving_kr).toBeNull();
    expect(batteryKnown.payback_years).toBeNull();

    const dieselKnown = economy({ ...DEFAULTS, dieselPrice_krPerL: 8 }, share);
    expect(dieselKnown.unknown).toEqual(['battery price']);
    expect(dieselKnown.dieselSaving_kr).not.toBeNull();
    expect(dieselKnown.om_kr).toBeNull();
    expect(dieselKnown.batteryReserve_kr).toBeNull();
    expect(dieselKnown.netYearlySaving_kr).toBeNull();
    expect(dieselKnown.breakEvenDieselPrice_krPerL).toBeNull();
  });

  it('a charger without a new battery never needs the battery price', () => {
    const chargerOnly: Params = { ...today, charger_kW: 1000, daytimeCharging: true, dieselPrice_krPerL: 8 };
    const e = economy(chargerOnly, 0.5);
    expect(e.unknown).toEqual([]);
    expect(e.investment.battery_kr).toBe(0);
    expect(e.investment.total_kr).not.toBeNull();
    expect(e.payback_years).not.toBeNull();
  });

  it('regression: with €700/kWh and 8 kr/l the v2 spreadsheet total 19.29 M kr comes back', () => {
    const e = economy(V2_PRICES, share);
    expect(e.investment.total_kr! / 1e6).toBeCloseTo(19.29, 1);
    expect(e.unknown).toEqual([]);
  });

  it('regression: with those prices every derived figure is a finite number', () => {
    const e = economy(V2_PRICES, share);
    for (const k of ['dieselSaving_kr', 'om_kr', 'batteryReserve_kr', 'netYearlySaving_kr', 'payback_years', 'loanPayment_kr', 'netYearlyCost_kr', 'perCar_kr', 'breakEvenDieselPrice_krPerL'] as const)
      expect(Number.isFinite(e[k]!)).toBe(true);
    expect(e.payback_years).toBeGreaterThan(40);
    expect(e.payback_years).toBeLessThan(70);
  });

  it('regression: paying the break-even diesel price pays the investment back in exactly the loan period', () => {
    const be = economy({ ...DEFAULTS, batteryPrice_eurPerKWh: 700 }, share).breakEvenDieselPrice_krPerL!;
    expect(economy({ ...DEFAULTS, batteryPrice_eurPerKWh: 700, dieselPrice_krPerL: be }, share).payback_years).toBeCloseTo(DEFAULTS.loanYears, 6);
  });

  it('the battery line is capacity × price × exchange rate, and only the battery line moves with the module count', () => {
    const a = investment({ ...withModules(DEFAULTS, 80), batteryPrice_eurPerKWh: 500 });
    const b = investment({ ...withModules(DEFAULTS, 120), batteryPrice_eurPerKWh: 500 });
    expect(a.battery_kr).toBeCloseTo(80 * 6.56 * 500 * DEFAULTS.eurToDkk, 2);
    expect(b.excludingBattery_kr).toBe(a.excludingBattery_kr);
    expect(b.battery_kr! - a.battery_kr!).toBeCloseTo(40 * 6.56 * 500 * DEFAULTS.eurToDkk, 2);
  });
});

describe('break-even curve', () => {
  it('300–1000 €/kWh in 25 € steps, diesel price rising with battery price', () => {
    const c = breakEvenCurve(DEFAULTS, share);
    expect(c).toHaveLength(29);
    expect(c[0].batteryPrice_eurPerKWh).toBe(300);
    expect(c.at(-1)!.batteryPrice_eurPerKWh).toBe(1000);
    for (let i = 1; i < c.length; i++) expect(c[i].dieselPrice_krPerL).toBeGreaterThan(c[i - 1].dieselPrice_krPerL);
  });

  it('agrees with the economy at the same battery price', () => {
    const c = breakEvenCurve(DEFAULTS, share);
    const at700 = c.find((x) => x.batteryPrice_eurPerKWh === 700)!;
    expect(at700.dieselPrice_krPerL).toBeCloseTo(economy({ ...DEFAULTS, batteryPrice_eurPerKWh: 700 }, share).breakEvenDieselPrice_krPerL!, 9);
  });

  it('does not depend on the prices set in the scenario', () => {
    expect(breakEvenCurve(V2_PRICES, share)).toEqual(breakEvenCurve(DEFAULTS, share));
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

  it('a charger-only scenario pays only for the charging side', () => {
    const inv = investment({ ...today, charger_kW: 1000, daytimeCharging: true });
    expect(inv.battery_kr).toBe(0);
    expect(inv.shipIntegration_kr).toBe(0);
    expect(inv.total_kr).toBeCloseTo((783_300 + 500_000 + 5_000_000 + 1_375_500 + 600_000 + 225_000) * 1.15, 2);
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

describe('diesel per year on the measured basis', () => {
  it("today's ferry burns the measured 168,000 l whatever its simulated year says", () => {
    const today = applyScenario(DEFAULTS, 'today');
    expect(dieselPerYear_L(today, economy(today, 0.06))).toBe(168_000);
  });

  it('any other scenario burns 168,000 l × (1 − its electric share), the complement of "diesel saved"', () => {
    const e = economy(DEFAULTS, 0.75);
    expect(dieselPerYear_L(DEFAULTS, e)).toBeCloseTo(42_000, 6);
    expect(dieselPerYear_L(DEFAULTS, e) + e.dieselAvoided_L).toBeCloseTo(168_000, 6);
  });
});
