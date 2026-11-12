import { describe, expect, it } from 'vitest';
import { cLimitedFrom, lateBand, niceAxis } from './whatif';

describe('lateBand', () => {
  it('spans from half a step below the slowest late speed to half a step above the fastest', () => {
    expect(lateBand([2, 2.5, 3, 3.5])).toEqual({ from: 1.75, to: 3.75 });
  });

  it('is null when no speed is late', () => {
    expect(lateBand([])).toBeNull();
  });
});

describe('niceAxis', () => {
  it('starts at zero, ends at a round number above the largest value, with the ticks in between', () => {
    const a = niceAxis(63.2, 4);
    expect(a.min).toBe(0);
    expect(a.max).toBeGreaterThanOrEqual(63.2);
    expect(a.ticks[0]).toBe(0);
    expect(a.ticks.at(-1)).toBe(a.max);
  });

  it('gives a usable axis for an all-zero series', () => {
    const a = niceAxis(0, 4);
    expect(a.max).toBeGreaterThan(0);
  });
});

describe('cLimitedFrom', () => {
  it('is the first charger size the battery limits, or null when none is', () => {
    expect(cLimitedFrom([{ charger_kW: 800, cLimited: false }, { charger_kW: 900, cLimited: true }, { charger_kW: 1000, cLimited: true }])).toBe(900);
    expect(cLimitedFrom([{ charger_kW: 800, cLimited: false }])).toBeNull();
  });
});
