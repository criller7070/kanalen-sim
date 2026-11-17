import { describe, expect, it } from 'vitest';
import { DEFAULTS } from '../../model/defaults';
import { simulateDay } from '../../model/day';
import { linear, rushSpans, socSeries, spansOverlap, ticks, wrapLabel } from './scale';

describe('chart scales', () => {
  it('linear maps the domain onto the range, including reversed ranges', () => {
    const y = linear(0, 100, 200, 0);
    expect(y(0)).toBe(200);
    expect(y(50)).toBe(100);
    expect(y(100)).toBe(0);
  });

  it('linear on an empty domain puts everything at the start of the range', () => {
    expect(linear(5, 5, 10, 20)(5)).toBe(10);
  });

  it('ticks(0, 100, 3) = [0, 50, 100]', () => expect(ticks(0, 100, 3)).toEqual([0, 50, 100]));

  it('ticks land on nice numbers inside the domain', () => {
    expect(ticks(0, 1000, 5)).toEqual([0, 200, 400, 600, 800, 1000]);
    expect(ticks(3, 97, 4)).toEqual([20, 40, 60, 80]);
  });
});

describe('battery series over the day', () => {
  it('socSeries starts at the first departure (after unplugging) at 90 % and never leaves 10–90 %', () => {
    const s = socSeries(simulateDay(DEFAULTS));
    expect(s[0][0]).toBeGreaterThanOrEqual(359);
    expect(s[0][0]).toBeLessThanOrEqual(360);
    expect(s[0][1]).toBeCloseTo(90, 6);
    for (const [, pct] of s) {
      expect(pct).toBeGreaterThanOrEqual(10 - 1e-9);
      expect(pct).toBeLessThanOrEqual(90 + 1e-9);
    }
  });

  it('has a point at every segment boundary, in time order', () => {
    const day = simulateDay(DEFAULTS);
    const s = socSeries(day);
    expect(s).toHaveLength(day.segments.length + 1);
    for (let i = 1; i < s.length; i++) expect(s[i][0]).toBeGreaterThanOrEqual(s[i - 1][0]);
  });

  it('is empty for an empty day', () => {
    const day = simulateDay(DEFAULTS);
    expect(socSeries({ ...day, segments: [] })).toEqual([]);
  });
});

describe('rush bands', () => {
  it('the default day has two rush spans, from the first rush departure to the departure after the last', async () => {
    const { scheduleRows } = await import('../../model/schedule');
    const rows = scheduleRows(DEFAULTS, simulateDay(DEFAULTS));
    expect(rushSpans(rows)).toEqual([
      { from: 360, to: 480 },
      { from: 900, to: 1020 }
    ]);
  });

  it('no rush rows, no spans', () => expect(rushSpans([])).toEqual([]));
});

describe('wrapping a chart label', () => {
  it('breaks at spaces so no line is longer than the limit', () => {
    expect(wrapLabel('Berth and approach – chart data too coarse here', 21)).toEqual(['Berth and approach –', 'chart data too', 'coarse here']);
  });

  it('balances the lines, so the last is not a lone word', () => {
    expect(wrapLabel('one two three four', 13)).toEqual(['one two', 'three four']);
  });

  it('keeps a label that already fits on one line, and a long word whole', () => {
    expect(wrapLabel('Short', 20)).toEqual(['Short']);
    expect(wrapLabel('Extraordinarily long', 5)).toEqual(['Extraordinarily', 'long']);
    expect(wrapLabel('', 5)).toEqual([]);
  });
});

describe('spansOverlap', () => {
  it('spans that cross overlap, spans apart do not', () => {
    expect(spansOverlap([0, 10], [8, 20])).toBe(true);
    expect(spansOverlap([0, 10], [12, 20])).toBe(false);
  });

  it('the gap counts: a RUSH tag and a cursor label a hair apart still collide', () => {
    expect(spansOverlap([0, 10], [11, 20], 2)).toBe(true);
    expect(spansOverlap([0, 10], [11, 20], 0)).toBe(false);
  });
});
