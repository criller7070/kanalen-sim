import { describe, expect, it } from 'vitest';
import { DEFAULTS } from './defaults';
import { applySheet, rowsFromGviz, SHEET_RULES, type SheetRow } from './sheet';

const row = (code: string, value: number | null, source = 'Quote from Corvus, 20 Nov 2026', date = '20 Nov 2026'): SheetRow => ({
  code,
  value,
  source,
  date
});

describe('the group numbers sheet', () => {
  it("a row with a number and a source replaces the code's value", () => {
    const r = applySheet(DEFAULTS, [row('batteryPrice_eurPerKWh', 600)]);
    expect(r.params.batteryPrice_eurPerKWh).toBe(600);
    expect(r.supplied.batteryPrice_eurPerKWh).toEqual({ source: 'Quote from Corvus, 20 Nov 2026', date: '20 Nov 2026', assumption: false });
    expect(r.skipped).toEqual([]);
  });

  it('no rows leaves the numbers as they are', () => {
    expect(applySheet(DEFAULTS, []).params).toEqual(DEFAULTS);
  });

  it('an empty row is neither used nor reported', () => {
    const r = applySheet(DEFAULTS, [row('dieselPrice_krPerL', null)]);
    expect(r.params.dieselPrice_krPerL).toBeNull();
    expect(r.skipped).toEqual([]);
  });

  it('a number without a source is skipped', () => {
    const r = applySheet(DEFAULTS, [row('batteryPrice_eurPerKWh', 600, '  ')]);
    expect(r.params.batteryPrice_eurPerKWh).toBeNull();
    expect(r.skipped).toEqual([{ code: 'batteryPrice_eurPerKWh', reason: 'no source' }]);
  });

  it('each number is checked by the same rule as in the sheet', () => {
    const r = applySheet(DEFAULTS, [
      row('batteryPrice_eurPerKWh', 0),
      row('transformer_mkr', 0),
      row('grant_pct', 101),
      row('loanYears', 12.5),
      row('fuelTank_L', NaN)
    ]);
    expect(r.params.batteryPrice_eurPerKWh).toBeNull();
    expect(r.params.transformer_mkr).toBe(0);
    expect(r.params.grant_pct).toBeNull();
    expect(r.params.loanYears).toBeNull();
    expect(r.params.fuelTank_L).toBeNull();
    expect(r.skipped).toEqual([
      { code: 'batteryPrice_eurPerKWh', reason: 'must be above 0' },
      { code: 'grant_pct', reason: 'must be from 0 to 100' },
      { code: 'loanYears', reason: 'must be a whole number above 0' },
      { code: 'fuelTank_L', reason: 'not a number' }
    ]);
  });

  it("only the sheet's numbers can be set", () => {
    const r = applySheet(DEFAULTS, [row('routeDistance_m', 5000), row('foo', 1)]);
    expect(r.params.routeDistance_m).toBe(DEFAULTS.routeDistance_m);
    expect(r.skipped).toEqual([
      { code: 'routeDistance_m', reason: "not one of the sheet's numbers" },
      { code: 'foo', reason: "not one of the sheet's numbers" }
    ]);
  });

  it('the first row wins when a code appears twice', () => {
    const r = applySheet(DEFAULTS, [row('batteryPrice_eurPerKWh', 600), row('batteryPrice_eurPerKWh', 700)]);
    expect(r.params.batteryPrice_eurPerKWh).toBe(600);
    expect(r.skipped).toEqual([{ code: 'batteryPrice_eurPerKWh', reason: 'appears twice' }]);
  });

  it('the battery window keeps its lowest charge below its highest', () => {
    const upsideDown = applySheet(DEFAULTS, [row('socMin_pct', 95)]);
    expect(upsideDown.params.socMin_pct).toBe(10);
    expect(upsideDown.params.socMax_pct).toBe(90);
    expect(upsideDown.supplied.socMin_pct).toBeUndefined();
    expect(upsideDown.skipped).toEqual([{ code: 'socMin_pct', reason: 'lowest charge must be below the highest' }]);

    const narrower = applySheet(DEFAULTS, [row('socMin_pct', 20), row('socMax_pct', 80)]);
    expect(narrower.params.socMin_pct).toBe(20);
    expect(narrower.params.socMax_pct).toBe(80);
    expect(narrower.skipped).toEqual([]);
  });

  it('a source starting with "Assumption" marks the number as an assumption', () => {
    const r = applySheet(DEFAULTS, [row('socMin_pct', 10, 'Assumption: the 10–90 % usable window')]);
    expect(r.supplied.socMin_pct?.assumption).toBe(true);
  });

  it("every sheet code is a key of the model's numbers", () => {
    expect(Object.keys(SHEET_RULES)).toHaveLength(24);
    for (const code of Object.keys(SHEET_RULES)) expect(code in DEFAULTS).toBe(true);
  });

  it('rowsFromGviz reads the values, sources, dates and codes', () => {
    const text = `/*O_o*/
google.visualization.Query.setResponse({"status":"ok","table":{"rows":[
  {"c":[{"v":10.0,"f":"10"},{"v":"Assumption: x"},{"v":"Emil"},{"v":"Date(2026,10,20)","f":"20 Nov 2026"},null,null,null,{"v":"socMin_pct"}]},
  {"c":[null,null,null,null,null,null,null,null]}]}});`;
    expect(rowsFromGviz(text)).toEqual([{ code: 'socMin_pct', value: 10, source: 'Assumption: x', date: '20 Nov 2026' }]);
  });

  it("rowsFromGviz refuses anything that isn't the sheet", () => {
    expect(() => rowsFromGviz('<!DOCTYPE html><html>')).toThrow(/^Numbers sheet:/);
    expect(() => rowsFromGviz('google.visualization.Query.setResponse({"status":"error","errors":[{"reason":"access_denied"}]});')).toThrow(
      /^Numbers sheet:/
    );
  });
});

describe('the group numbers sheet, as typed', () => {
  const gviz = (cells: string) => `google.visualization.Query.setResponse({"status":"ok","table":{"rows":[${cells}]}});`;

  it('a percentage typed with a % sign counts as the number typed', () => {
    const text = gviz('{"c":[{"v":0.15,"f":"15%"},{"v":"Lemvig email"},null,null,null,null,null,{"v":"grant_pct"}]}');
    expect(rowsFromGviz(text)[0].value).toBe(15);
  });

  it('a sheet whose rows carry none of the codes fails, rather than dropping every number', () => {
    const moved = gviz('{"c":[{"v":600},{"v":"Quote"},null,null,null,null,{"v":"batteryPrice_eurPerKWh"},{"v":"Unknown"}]}');
    expect(() => rowsFromGviz(moved)).toThrow(/^Numbers sheet:/);
  });
});
