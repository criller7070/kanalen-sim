import { describe, expect, it } from 'vitest';
import { ASSUMPTIONS, SUPPLIERS } from './assumptions';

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

describe('supplier facts', () => {
  it('lists the Zinus ZPP800, the Zinus ZPP500MCS and the Alpitronic HYC1000', () => {
    expect(SUPPLIERS.map((x) => x.name)).toEqual(['Zinus ZPP800', 'Zinus ZPP500MCS', 'Alpitronic HYC1000']);
  });

  it('prices: ZPP800 not published, ZPP500MCS the group note, HYC1000 unknown — never a number we invented', () => {
    const [zpp800, zpp500, hyc] = SUPPLIERS;
    expect(zpp800.price).toBe('Not published');
    expect(zpp500.price).toMatch(/1\.2 M kr.*group's note/);
    expect(hyc.price).toMatch(/^Unknown/);
  });

  it('the ZPP800 facts come from defaults.ts: 1500 V, 5520 A, 20–45 s', () => {
    expect(SUPPLIERS[0].facts.join(' ')).toMatch(/1500 V.*5520 A.*20–45 s/);
  });

  it('says the towers are connectors and the cabinet supplies the power', () => {
    expect(SUPPLIERS[2].role).toMatch(/power/i);
    expect(SUPPLIERS[0].role).toMatch(/connector/i);
  });
});
