import { describe, expect, it } from 'vitest';
import { applyPreset, DEFAULTS, PRESETS } from './defaults';
import { decodeParams, encodeParams } from './urlState';

describe('URL state', () => {
  it('defaults encode to an empty query string', () => {
    expect(encodeParams(DEFAULTS)).toBe('');
  });

  it('round-trips every preset', () => {
    for (const preset of PRESETS) {
      const p = applyPreset(DEFAULTS, preset);
      expect(decodeParams(encodeParams(p))).toEqual(p);
    }
  });

  it('round-trips numbers, booleans and strings', () => {
    const p = { ...DEFAULTS, current_kn: -1.3, aggerOn: true, dayType: 'custom' as const, customFirst: '05:30', powerFactor: 0.1 + 0.2 };
    const q = encodeParams(p);
    expect(q).toContain('powerFactor=0.3');
    expect(decodeParams(q)).toEqual({ ...p, powerFactor: 0.3 });
  });

  it('ignores junk', () => {
    const p = decodeParams('cruiseSpeed_kn=fast&chemistry=unobtainium&aggerOn=maybe&customFirst=29:99&nope=1');
    expect(p).toEqual(DEFAULTS);
  });

  it('keeps extra keys such as the open tab', () => {
    expect(encodeParams(DEFAULTS, { tab: 'economy' })).toBe('tab=economy');
  });
});
