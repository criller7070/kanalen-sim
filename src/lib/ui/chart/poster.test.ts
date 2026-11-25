import { describe, expect, it } from 'vitest';
import { DEFAULTS } from '../../model/defaults';
import { simulateDay } from '../../model/day';
import { scheduleRows } from '../../model/schedule';
import { POSTER, posterChart } from './poster';
import { rushSpans } from './scale';

const day = simulateDay(DEFAULTS);
const rows = scheduleRows(DEFAULTS, day);
const c = posterChart(day, rows, DEFAULTS);

describe('A1-landscape poster chart (841 mm wide)', () => {
  it('is 841 mm wide, and every drawn point sits inside the sheet', () => {
    expect(POSTER.w).toBe(841);
    const xs = [...c.series.map((p) => p[0]), ...c.bands.map((b) => b.x), ...c.bands.map((b) => b.x + b.w)];
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(c.plot.l);
    expect(Math.max(...xs)).toBeLessThanOrEqual(c.plot.r + 0.001);
    for (const [, y] of c.series) {
      expect(y).toBeGreaterThanOrEqual(c.plot.t);
      expect(y).toBeLessThanOrEqual(c.plot.b);
    }
  });

  it('has one amber band per rush span, hourly clock ticks and 0 / 50 / 100 on the percent axis', () => {
    expect(c.bands).toHaveLength(rushSpans(rows).length);
    expect(c.xTicks.every((t) => /^\d\d:00$/.test(t.label))).toBe(true);
    expect(c.xTicks.length).toBeGreaterThan(8);
    expect(c.yTicks.map((t) => t.label)).toEqual(['0', '50', '100']);
  });

  it("draws the battery window's ceiling and floor, and marks the lowest return", () => {
    expect(c.hlines.map((l) => l.label)).toEqual([`max ${DEFAULTS.socMax_pct} %`, `min ${DEFAULTS.socMin_pct} %`]);
    expect(c.marker).not.toBeNull();
    expect(c.marker!.label).toMatch(/ %$/);
  });
});
