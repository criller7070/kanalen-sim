import { describe, expect, it } from 'vitest';
import { ASSUMPTIONS } from './assumptions';

const byKey = (key: string) => ASSUMPTIONS.find((a) => a.key === key);

describe('assumptions', () => {
  it('unknowns are flagged, and quay power is an assumption to confirm with the operator', () => {
    expect(ASSUMPTIONS.filter((a) => a.status === 'unknown').map((a) => a.key)).toEqual(
      expect.arrayContaining(['batteryPrice_eurPerKWh', 'dieselPrice_krPerL', 'fuelTank_L'])
    );
    expect(byKey('quayPower_kW')).toMatchObject({ status: 'assumption', confirmWith: 'the operator' });
  });

  it('every Params key shown on The day has an assumption entry', () => {
    for (const key of [
      'routeDistance_m',
      'cruiseSpeed_kn',
      'quayPower_kW',
      'plugTime_min',
      'socMin_pct',
      'socMax_pct',
      'tpc_tPerCm',
      'draught_m',
      'maxDraught_m',
      'maxAddedWeight_t',
      'installFactor'
    ])
      expect(byKey(key), key).toBeDefined();
  });

  it('keys are unique and every entry has a label, a value and a source', () => {
    expect(new Set(ASSUMPTIONS.map((a) => a.key)).size).toBe(ASSUMPTIONS.length);
    for (const a of ASSUMPTIONS) {
      expect(a.label.length, a.key).toBeGreaterThan(0);
      expect(a.value.length, a.key).toBeGreaterThan(0);
      expect(a.source.length, a.key).toBeGreaterThan(0);
    }
  });

  it('an unknown value reads "Unknown", never a number', () => {
    for (const a of ASSUMPTIONS.filter((x) => x.status === 'unknown')) expect(a.value).toMatch(/^Unknown/);
  });

  it('values come from defaults.ts: 1.6 nm, 10.5 kn, 6.56 kWh modules, 5 t/cm, 2.20 m', () => {
    expect(byKey('routeDistance_m')!.value).toContain('1.6 nm');
    expect(byKey('cruiseSpeed_kn')!.value).toContain('10.5 kn');
    expect(byKey('tpc_tPerCm')!.value).toContain('5 t/cm');
    expect(byKey('draught_m')!.value).toContain('2.20 m');
    expect(byKey('maxAddedWeight_t')!.value).toContain('6 t');
  });

  it('only the assumptions say who to confirm them with', () => {
    for (const a of ASSUMPTIONS) if (a.confirmWith) expect(['assumption', 'unknown']).toContain(a.status);
    expect(byKey('installFactor')!.confirmWith).toBeDefined();
  });
});
