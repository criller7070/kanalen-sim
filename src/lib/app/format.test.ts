import { describe, expect, it } from 'vitest';
import { applyScenario, DEFAULTS, type Params } from '../model/defaults';
import { simulateDay } from '../model/day';
import { scheduleRows } from '../model/schedule';
import { dayFacts, fmtMaybe, kr, num, verdictLines } from './format';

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
