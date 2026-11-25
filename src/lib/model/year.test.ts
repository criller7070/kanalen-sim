import { describe, expect, it } from 'vitest';
import { applyScenario } from './defaults';
import { V2 as DEFAULTS, V2_840 } from './fixtures';
import { simulateYear } from './year';

/** The spreadsheet's crossing: 55 kWh in 15.5 min. Expected values are worked out by hand from it. */
const SHEET = { energy_kWh: 55, time_min: 15.5 };

const solution840 = V2_840;
const today = applyScenario(DEFAULTS, 'today');

describe('year', () => {
  it('a year is 365 days, 5,333 round trips and 698.8 MWh', () => {
    const y = simulateYear(DEFAULTS, SHEET);
    expect(y.days).toBe(365);
    expect(y.trips).toBe(5333);
    expect(y.energy_kWh).toBeCloseTo(698_764.5, 3);
  });

  it('630 kWh: only the 20 non-stop days need diesel – 18,463 kWh → 97.36 % electric', () => {
    const y = simulateYear(DEFAULTS, SHEET);
    expect(y.diesel_kWh).toBeCloseTo(20 * 923.1667, 2);
    expect(y.electricShare).toBeCloseTo(1 - (20 * 923.1667) / 698_764.5, 5);
    expect(y.dieselLitres).toBeCloseTo(20 * 923.1667 * 0.257, 2);
  });

  it('840 kWh: 97.84 % electric', () => {
    expect(simulateYear(solution840, SHEET).electricShare).toBeCloseTo(0.978386, 5);
  });

  it('lists every day type with its number of days; regular days are fully electric', () => {
    const y = simulateYear(DEFAULTS, SHEET);
    expect(y.byDayType.map((d) => [d.id, d.days])).toEqual([
      ['winter-weekday', 186],
      ['winter-sat', 38],
      ['winter-sun', 47],
      ['summer-weekday', 46],
      ['summer-sat', 13],
      ['summer-sun', 13],
      ['dec-24-31', 2],
      ['non-stop', 20]
    ]);
    for (const d of y.byDayType) expect(d.totals.diesel_kWh > 0).toBe(d.id === 'non-stop');
  });

  it('more non-stop days mean more diesel', () => {
    const y = simulateYear({ ...DEFAULTS, nonStopDays: 40 }, SHEET);
    expect(y.diesel_kWh).toBeCloseTo(40 * 923.1667, 2);
    expect(y.byDayType.find((d) => d.id === 'summer-weekday')!.days).toBe(26);
  });

  it('today as operated: every day only the overnight charge is electric – 124.8 kWh × 365 ÷ 0.92 from the grid', () => {
    const y = simulateYear(today, SHEET);
    expect(y.diesel_kWh).toBeCloseTo(698_764.5 - 365 * 124.8, 3);
    expect(y.grid_kWh).toBeCloseTo((365 * 124.8) / 0.92, 3);
    expect(y.electricShare).toBeCloseTo(0.06519, 4);
  });
});
