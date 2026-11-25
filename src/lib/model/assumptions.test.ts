import { describe, expect, it } from 'vitest';
import { ASSUMPTIONS, assumptionsFor, FORMULAS, formulasFor, GROUPS, LIMITATIONS, limitationsFor, NOT_REGULATORY, STATUS_LABEL, SUPPLIERS, suppliersFor } from './assumptions';
import { DEFAULTS } from './defaults';
import { applySheet, type SheetRow } from './sheet';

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
      'maxAddedWeight_t'
    ])
      expect(byKey(key), key).toBeDefined();
  });

  it('the batteries are weighed by module mass alone: no installation factor anywhere on the sheet', () => {
    expect(byKey('installFactor')).toBeUndefined();
    const text = [...ASSUMPTIONS.map((a) => `${a.label} ${a.value}`), ...FORMULAS.map((f) => f.formula), ...LIMITATIONS].join(' ');
    expect(text).not.toMatch(/installation factor/i);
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

  it("grid prices wait for NOE's level and size; the source lists NOE's prices by level; N1 is gone", () => {
    for (const key of ['gridConnection_krPerMVA', 'gridPowerCharge_krPerKW']) {
      expect(byKey(key), key).toMatchObject({ status: 'unknown', confirmWith: 'NOE', value: 'Unknown – no source yet' });
      expect(byKey(key)!.source, key).toMatch(/NOE Net.*A-lav.*B-høj/);
    }
    expect(JSON.stringify(ASSUMPTIONS)).not.toMatch(/\bN1\b/);
  });

  it('no economy price without a source: each reads Unknown and says who can supply it', () => {
    const prices = [
      'batteryPrice_eurPerKWh',
      'dieselPrice_krPerL',
      'powerCabinet_mkr',
      'receiver_mkr',
      'dcdc_eurPerKW',
      'shipIntegration_mkr',
      'gridConnection_krPerMVA',
      'transformer_mkr',
      'cableLength_m',
      'contingency_pct',
      'grant_pct',
      'elPrice_krPerKWh',
      'gridPowerCharge_krPerKW',
      'om_pct',
      'gensetMaint_krPerKWh',
      'interest_pct',
      'batteryLife_years'
    ];
    for (const key of prices) {
      expect(byKey(key), key).toMatchObject({ status: 'unknown', value: 'Unknown – no source yet' });
      expect(byKey(key)!.confirmWith, key).toBeTruthy();
    }
  });

  it("the ZPP800 tower price is an assumption: the group's estimate from Zinus's ZPP500MCS quote", () => {
    expect(byKey('connectorTower_mkr')).toMatchObject({ status: 'assumption', value: 'About 7.2 mio. kr', confirmWith: 'Zinus' });
    expect(byKey('connectorTower_mkr')!.source).toMatch(/^Group estimate: 6 × Zinus's quote for the ZPP500MCS \(1.2 mio. kr\)/);
  });

  it('the 10–90 % battery window is an assumption to confirm with Corvus', () => {
    for (const key of ['socMin_pct', 'socMax_pct']) expect(byKey(key), key).toMatchObject({ status: 'assumption', confirmWith: 'Corvus' });
  });

  it('the factors the estimates use have sources: Energistyrelsen for CO₂, Nationalbanken for the euro', () => {
    expect(byKey('co2Diesel_kgPerL')).toMatchObject({ status: 'source' });
    expect(byKey('co2Diesel_kgPerL')!.source).toMatch(/Energistyrelsen.*Energistyrelsen/);
    expect(byKey('co2Diesel_kgPerL')!.value).toBe('2.64 kg per litre of diesel · 69.3 g per kWh from the grid (West Denmark, 2026)');
    expect(byKey('eurToDkk')).toMatchObject({ status: 'source', value: '1 € = 7.46038 kr' });
    expect(byKey('eurToDkk')!.source).toMatch(/Nationalbank/);
  });

  it("today's yearly diesel is an estimate scaled up from 27 days of October 2026, not a measured year", () => {
    expect(byKey('baselineDiesel_L')).toMatchObject({ status: 'assumption', confirmWith: 'the operator' });
    expect(byKey('baselineDiesel_L')!.source).toMatch(/27 days of October 2026, scaled to a year/);
    expect(FORMULAS.map((f) => f.formula).join(' ')).not.toMatch(/measured baseline/);
  });

  it('only the assumptions say who to confirm them with', () => {
    for (const a of ASSUMPTIONS) if (a.confirmWith) expect(['assumption', 'unknown']).toContain(a.status);
    expect(byKey('quayPower_kW')!.confirmWith).toBeDefined();
  });
});

describe('supplier facts', () => {
  it('lists the Zinus ZPP800, the Zinus ZPP500MCS and the Alpitronic HYC1000', () => {
    expect(SUPPLIERS.map((x) => x.name)).toEqual(['Zinus ZPP800', 'Zinus ZPP500MCS', 'Alpitronic HYC1000']);
  });

  it("prices: the ZPP500MCS is Zinus's quote, the ZPP800 the group's labelled estimate, the HYC1000 unknown", () => {
    const [zpp800, zpp500, hyc] = SUPPLIERS;
    expect(zpp500.price).toBe("1.2 mio. kr: Zinus's quote to the group");
    expect(zpp800.price).toBe('About 7.2 mio. kr: group estimate, 6 × the ZPP500MCS quote');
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

describe('the assumptions sheet content', () => {
  it('every entry belongs to a group, and the groups sit together in the order of GROUPS', () => {
    for (const a of ASSUMPTIONS) expect(GROUPS, a.key).toContain(a.group);
    const order = ASSUMPTIONS.map((a) => GROUPS.indexOf(a.group));
    expect(order).toEqual([...order].sort((x, y) => x - y));
    for (const g of GROUPS) expect(ASSUMPTIONS.some((a) => a.group === g), g).toBe(true);
  });

  it('every status has a label', () => {
    expect(STATUS_LABEL).toEqual({ measured: 'Measured', source: 'Source', assumption: 'Assumption', unknown: 'Unknown' });
  });

  it('lists the formulas of spec 7.1, 7.3 and 7.5 with the numbers from defaults.ts', () => {
    const text = FORMULAS.map((f) => f.formula).join(' ');
    expect(text).toContain('P_ref × (v ÷ 10.5)³');
    expect(text).toContain('748 kW');
    expect(text).toContain('2.5 min');
    expect(text).toContain('1.4 × capacity into the battery');
    expect(text).toContain('60 kW');
    expect(text).toContain('45.5 kg');
    expect(text).toContain('93 kg');
    expect(text).toContain('5 t/cm');
    expect(FORMULAS.length).toBeGreaterThanOrEqual(6);
  });

  it('states the limitations, including that nothing here is a regulatory or naval-architecture assessment', () => {
    expect(LIMITATIONS.length).toBeGreaterThanOrEqual(6);
    expect(LIMITATIONS.join(' ')).toMatch(/naval-architecture/);
    expect(NOT_REGULATORY).toBe('This is not a regulatory assessment.');
  });
});

describe('assumptions with numbers from the group sheet', () => {
  const row = (code: string, value: number, source = 'Quote from Corvus, 20 Nov 2026', date = '20 Nov 2026'): SheetRow => ({ code, value, source, date });
  const listFor = (...rows: SheetRow[]) => {
    const { params, supplied } = applySheet(DEFAULTS, rows);
    return { list: assumptionsFor(params, supplied), suppliers: suppliersFor(params, supplied) };
  };
  const find = (list: ReturnType<typeof assumptionsFor>, key: string) => list.find((a) => a.key === key);

  it('a number from the sheet shows its source and date', () => {
    const a = find(listFor(row('batteryPrice_eurPerKWh', 600)).list, 'batteryPrice_eurPerKWh');
    expect(a).toMatchObject({ value: '€600 per kWh', source: 'Quote from Corvus, 20 Nov 2026 (20 Nov 2026)', status: 'source' });
    expect(a?.confirmWith).toBeUndefined();
  });

  it('half a pair stays unknown', () => {
    expect(find(listFor(row('dcdc_kW', 1000)).list, 'dcdc_eurPerKW')?.status).toBe('unknown');
  });

  it("a quote for the tower replaces the group's estimate", () => {
    const { list, suppliers } = listFor(row('connectorTower_mkr', 6.5, 'Quote from Zinus, 20 Nov 2026'));
    expect(find(list, 'connectorTower_mkr')).toMatchObject({ value: '6.5 mio. kr', status: 'source' });
    expect(suppliers[0].price.startsWith('6.5 mio. kr: ')).toBe(true);
  });

  it('the battery window from the sheet stays an assumption', () => {
    const a = find(listFor(row('socMin_pct', 10, 'Assumption: the 10–90 % usable window')).list, 'socMin_pct');
    expect(a).toMatchObject({ status: 'assumption', confirmWith: 'Corvus' });
  });

  it('the formulas show the battery window in use', () => {
    const usable = formulasFor({ ...DEFAULTS, socMin_pct: 20, socMax_pct: 80 }).find((f) => f.name === 'Usable battery');
    expect(usable?.formula.startsWith('20–80 % of capacity')).toBe(true);
  });

  it("the code's lists are the lists for DEFAULTS", () => {
    expect(ASSUMPTIONS).toEqual(assumptionsFor(DEFAULTS));
    expect(FORMULAS).toEqual(formulasFor(DEFAULTS));
    expect(SUPPLIERS).toEqual(suppliersFor(DEFAULTS));
  });
});

describe('assumptions that follow the numbers in use', () => {
  it('a fuel tank volume from the sheet shows on its row', () => {
    const { params, supplied } = applySheet(DEFAULTS, [{ code: 'fuelTank_L', value: 3000, source: 'Operator email', date: '' }]);
    expect(assumptionsFor(params, supplied).find((a) => a.key === 'fuelTank_L')).toMatchObject({ value: '3,000 l', status: 'source', source: 'Operator email' });
  });

  it('the limitations name the highest charge in use', () => {
    expect(limitationsFor({ ...DEFAULTS, socMax_pct: 80 }).join(' ')).toMatch(/up to 80 %/);
    expect(LIMITATIONS).toEqual(limitationsFor(DEFAULTS));
  });
});
