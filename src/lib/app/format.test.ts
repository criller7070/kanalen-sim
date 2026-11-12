import { describe, expect, it } from 'vitest';
import { fmtMaybe, kr, num } from './format';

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
