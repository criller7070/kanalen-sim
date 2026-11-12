/**
 * Acceptance tests from the v2 spec ("Kanalen – a day on battery", 11 Nov 2026).
 * The expected values are the results of the group's spreadsheet; the model must reproduce them.
 * Numbering follows the spec.
 */
import { describe, expect, it } from 'vitest';
import { applyScenario, DEFAULTS, type DayTypeId, type Params } from './defaults';
import { crossing, propulsionPower_kW } from './sailing';
import { simulateDay } from './day';
import { simulateYear } from './year';
import { investment } from './economy';
import { weight } from './weight';

/** The spec fixes the energy per crossing at the measured 55 kWh for tests 3–7. */
const E55 = { energy_kWh: 55 };

const solution630 = DEFAULTS;
const solution840 = applyScenario(DEFAULTS, 'solution-840');
const today = applyScenario(DEFAULTS, 'today');

const day = (p: Params, dayType: DayTypeId) => simulateDay(p, { dayType, ...E55 }).totals;

function within(actual: number, target: number, tolerance: number) {
  expect(actual).toBeGreaterThanOrEqual(target - tolerance);
  expect(actual).toBeLessThanOrEqual(target + tolerance);
}

describe('acceptance tests (= the spreadsheet)', () => {
  it('1. crossing takes 15.5 ± 0.3 min and 55 ± 2 kWh at defaults', () => {
    const c = crossing(DEFAULTS);
    within(c.time_min, 15.5, 0.3);
    within(c.energy_kWh, 55, 2);
  });

  it('2. P(8 kn) / P(7 kn) ≈ 1.49 with exponent 3', () => {
    expect(propulsionPower_kW(DEFAULTS, 8) / propulsionPower_kW(DEFAULTS, 7)).toBeCloseTo(1.49, 2);
  });

  it('3. Today (156 kWh, 39 kW), Winter Mon–Fri: electric share ≈ 14 % ± 4 pp – the spreadsheet figure, which lets the 39 kW cable charge at every Thyborøn stop', () => {
    const spreadsheetToday: Params = { ...today, daytimeCharging: true };
    within(day(spreadsheetToday, 'winter-weekday').electricShare * 100, 14, 4);
  });

  it('3b. Today as operated (cable only overnight, no daytime charging), Winter Mon–Fri: only the overnight charge is electric, ≈ 6.4 %', () => {
    // 156 kWh × (90 % − 10 %) = 124.8 kWh usable, of a 1940.5 kWh day (15 round trips at 55 kWh + 290.5 min at 60 kW).
    expect(today.daytimeCharging).toBe(false);
    expect(day(today, 'winter-weekday').electricShare * 100).toBeCloseTo(6.43, 1);
  });

  it('3c. Today as operated burns the measured 168,000 l of diesel per year (± 1 %)', () => {
    within(simulateYear(today, E55).dieselLitres, 168_000, 1_680);
  });

  it('4. Solution 630 kWh, Winter and Summer Mon–Fri: 100 % electric, lowest battery arriving at Thyborøn ≈ 264 ± 10 kWh', () => {
    for (const dayType of ['winter-weekday', 'summer-weekday'] as const) {
      const t = day(solution630, dayType);
      expect(t.diesel_kWh).toBe(0);
      expect(t.electricShare).toBe(1);
      within(t.minArrivalThyboron_kWh, 264, 10);
    }
  });

  it('5. Solution 840 kWh, Winter and Summer Mon–Fri: 100 % electric, lowest battery ≈ 463 ± 10 kWh', () => {
    for (const dayType of ['winter-weekday', 'summer-weekday'] as const) {
      const t = day(solution840, dayType);
      expect(t.diesel_kWh).toBe(0);
      expect(t.electricShare).toBe(1);
      within(t.minArrivalThyboron_kWh, 463, 10);
    }
  });

  it('6. Non-stop every 40 min: 630 kWh → 64 ± 2 % electric, 840 kWh → 72 ± 2 %', () => {
    within(day(solution630, 'non-stop').electricShare * 100, 64, 2);
    within(day(solution840, 'non-stop').electricShare * 100, 72, 2);
  });

  it('7. Whole year with 20 non-stop days: 630 kWh → 97.2 ± 0.5 % electric, 840 kWh → 97.8 ± 0.5 %', () => {
    expect(DEFAULTS.nonStopDays).toBe(20);
    within(simulateYear(solution630, E55).electricShare * 100, 97.2, 0.5);
    within(simulateYear(solution840, E55).electricShare * 100, 97.8, 0.5);
  });

  it('8. Business case 630 kWh: total investment 19.3 ± 0.2 mio. kr, 14.5 ± 0.2 mio. kr after the grant', () => {
    const inv = investment(solution630);
    within(inv.total_kr / 1e6, 19.3, 0.2);
    within(inv.net_kr / 1e6, 14.5, 0.2);
  });

  it('9. Weight, 630 kWh Dolphin Power: 630 × 7.87 × 1.4 − 2.84 ≈ 4.1 t → ≈ 0.8 cm at 5 t/cm', () => {
    const w = weight(solution630);
    expect(w.added_t).toBeCloseTo(4.1, 1);
    expect(w.extraDraught_cm).toBeCloseTo(0.8, 1);
  });
});
