import { describe, expect, it } from 'vitest';
import { applyScenario, DEFAULTS } from './defaults';
import { crossing } from './sailing';
import { simulateDay } from './day';
import { weight } from './weight';
import { warnings } from './verdict';
import { formatClock, scheduleRows } from './schedule';

describe('formatClock', () => {
  it('HH:MM, and +1d once the clock passes midnight', () => {
    expect(formatClock(400)).toBe('06:40');
    expect(formatClock(1439.6)).toBe('00:00 +1d');
    expect(formatClock(1440)).toBe('00:00 +1d');
    expect(formatClock(1530)).toBe('01:30 +1d');
    expect(formatClock(2900)).toBe('00:20 +2d');
  });
});

describe('departure schedule', () => {
  it('15 rows, rush = trips 1–3 and 11–13, lowest = trips 4 and 14 at 56 %, last row overnight', () => {
    const r = scheduleRows(DEFAULTS, simulateDay(DEFAULTS));
    expect(r).toHaveLength(15);
    expect(r.filter((x) => x.rush).map((x) => x.n)).toEqual([1, 2, 3, 11, 12, 13]);
    expect(r.filter((x) => x.lowest).map((x) => x.n)).toEqual([4, 14]);
    expect(Math.round(r[3].socReturn_pct)).toBe(56);
    expect(r[0].available_min).toBeCloseTo(7.4, 1);
    expect(r[0].added_kWh).toBeCloseTo(100.8, 0);
    expect(r[0].fullAfter_min).toBeNull();
    expect(r[4].fullAfter_min).toBeCloseTo(9.4, 0);
    expect(r[14].overnight).toBe(true);
    expect(r.filter((x) => x.overnight)).toHaveLength(1);
  });

  it('every trip of the default day is on battery', () => {
    expect(scheduleRows(DEFAULTS, simulateDay(DEFAULTS)).every((x) => x.onBattery)).toBe(true);
  });

  it('the overnight row shows the night charge; Today charges nothing by day', () => {
    const night = scheduleRows(DEFAULTS, simulateDay(DEFAULTS)).at(-1)!;
    expect(night.chargePower_kW).toBeCloseTo(881.7, 0);
    expect(night.added_kWh).toBeGreaterThan(0);
    expect(night.fullAfter_min).not.toBeNull();
    const t = applyScenario(DEFAULTS, 'today');
    const rows = scheduleRows(t, simulateDay(t)).filter((x) => !x.overnight);
    expect(rows.every((x) => x.chargePower_kW === 0 && x.added_kWh === 0 && x.fullAfter_min === null)).toBe(true);
  });

  it('scheduleRows at 2 kn: finite, late, and past midnight formatted +1d', () => {
    const p = { ...DEFAULTS, cruiseSpeed_kn: 2 };
    const d = simulateDay(p);
    const r = scheduleRows(p, d);
    for (const x of r) for (const v of Object.values(x)) if (typeof v === 'number') expect(Number.isFinite(v)).toBe(true);
    expect(r.some((x) => x.late_min > 0)).toBe(true);
    expect(warnings(p, d, weight(p), crossing(p)).map((w) => w.id)).toContain('late');
    expect(formatClock(1530)).toBe('01:30 +1d');
    expect(formatClock(r.at(-1)!.arriveThyboron)).toContain('+1d');
  });

  it('charger at 100 kW never adds negative energy', () => {
    const p = { ...DEFAULTS, charger_kW: 100 };
    for (const x of scheduleRows(p, simulateDay(p))) expect(x.added_kWh).toBeGreaterThanOrEqual(0);
  });
});
