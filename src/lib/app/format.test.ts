import { describe, expect, it } from 'vitest';
import { applyScenario, DEFAULTS, type Params } from '../model/defaults';
import { simulateDay } from '../model/day';
import { scheduleRows } from '../model/schedule';
import { chargeCell, dayFacts, fmtMaybe, kr, lowestLine, momentLine, momentParts, num, verdictLines } from './format';
import { stateAt } from '../model/day';

describe('format', () => {
  it('fmtMaybe never prints NaN, null or ∞', () => {
    expect(fmtMaybe(null, kr, 'battery price not yet known')).toBe('Unknown – battery price not yet known');
    expect(fmtMaybe(Infinity, kr, 'no saving')).toBe('Unknown – no saving');
    expect(fmtMaybe(Number.NaN, kr, 'no saving')).toBe('Unknown – no saving');
  });

  it('fmtMaybe formats a known number', () => expect(fmtMaybe(950, kr, 'x')).toBe('950 kr'));

  it('num uses a typographic minus and never "-0"', () => {
    expect(num(-3)).toBe('−3');
    expect(num(-0.2)).toBe('0');
  });
});

describe('dayFacts', () => {
  const facts = (p: Params) => dayFacts(scheduleRows(p, simulateDay(p)));

  it('sums up the default winter weekday', () =>
    expect(facts(DEFAULTS)).toBe('15 round trips · 15 fully on battery · round trip 32 min · charging 101–211 kWh per round trip'));

  it('says so when Today never charges by day', () =>
    expect(facts(applyScenario(DEFAULTS, 'today'))).toBe('15 round trips · 0 fully on battery · round trip 32 min · no charging by day'));

  it('shows one figure when every stop charges the same', () =>
    expect(facts({ ...DEFAULTS, dayType: 'non-stop' })).toBe('23 round trips · 14 fully on battery · round trip 32 min · charging 101 kWh per round trip'));
});

describe('verdictLines', () => {
  it('keeps a one-part headline whole', () => expect(verdictLines('Runs 100 % on battery')).toEqual({ headline: 'Runs 100 % on battery', limit: '' }));

  it('puts the broken limit under "Not feasible"', () =>
    expect(verdictLines('Not feasible: over the 6 t extra-weight limit')).toEqual({ headline: 'Not feasible', limit: 'Over the 6 t extra-weight limit' }));
});

describe('departure schedule charging cell', () => {
  const rows = scheduleRows(DEFAULTS, simulateDay(DEFAULTS));

  it('a rush-hour stop that does not fill: kWh added and the minutes', () => expect(chargeCell(rows[0])).toBe('+101 kWh · 7 min'));

  it('a stop that fills: when it is full, of how many minutes', () => {
    expect(chargeCell(rows[4])).toBe('+128 kWh · full after 9 of 27 min');
    expect(chargeCell(rows[3])).toBe('+211 kWh · full after 15 of 27 min');
  });

  it('the last row is the night at Thyborøn, and says whether it refills', () => {
    expect(chargeCell(rows.at(-1)!)).toBe('Overnight at Thyborøn · refills');
    expect(chargeCell({ ...rows.at(-1)!, fullAfter_min: null })).toBe('Overnight at Thyborøn · not full by morning');
  });

  it('no charger by day: says so instead of "+0 kWh"', () => {
    expect(chargeCell({ ...rows[0], chargePower_kW: 0, added_kWh: 0 })).toBe('No charging by day');
  });
});

describe('the chart tooltip line', () => {
  const day = simulateDay(DEFAULTS);

  it('08:45 at Thyborøn, charging', () => expect(momentLine(stateAt(day, 525), 1)).toMatch(/^08:45 · Thyborøn · charging · \d+ kWh · \d+ %$/));

  it('06:06 at sea, sailing to Agger', () => expect(momentLine(stateAt(day, 366), 1)).toMatch(/^06:06 · at sea · sailing to Agger · /));

  it('at Agger, docked without a charger', () => expect(momentLine(stateAt(day, 375), 1)).toMatch(/^06:15 · Agger · at the quay · /));

  it('the plug minute before a departure is unplugging, after arriving it is plugging in', () => {
    const rows = scheduleRows(DEFAULTS, day);
    expect(momentLine(stateAt(day, rows[3].arriveThyboron + 0.25), 1)).toContain('plugging in');
    expect(momentLine(stateAt(day, rows[4].departThyboron - 0.25), 1)).toContain('unplugging');
  });

  it('momentParts gives the place and activity on their own, for the play bar', () => {
    expect(momentParts(stateAt(day, 525), 1)).toMatchObject({ time: '08:45', place: 'Thyborøn', activity: 'charging' });
  });

  it('diesel is named when the generators run', () => {
    const p = applyScenario(DEFAULTS, 'today');
    const d = simulateDay(p);
    const t = d.segments.find((s) => s.diesel_kW > 0 && s.kind === 'sail')!.t0 + 0.1;
    expect(momentLine(stateAt(d, t), p.plugTime_min)).toContain('on diesel');
  });
});

describe('the lowest-battery line over the chart', () => {
  const rows = scheduleRows(DEFAULTS, simulateDay(DEFAULTS));
  it('names both lowest returns', () => expect(lowestLine(rows)).toBe('lowest 56 % at 08:32 and 17:32'));
  it('many lowest returns are counted, not listed', () => {
    expect(lowestLine(rows.map((r) => ({ ...r, lowest: true, socReturn_pct: 10 })))).toBe('lowest 10 % at 06:32 and 14 more');
  });
  it('no rows, no line', () => expect(lowestLine([])).toBe(''));
});
