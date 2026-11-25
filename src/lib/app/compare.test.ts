import { describe, expect, it } from 'vitest';
import { DEFAULTS, withModules, type Params } from '../model/defaults';
import { simulateDay } from '../model/day';
import { economy } from '../model/economy';
import { weight } from '../model/weight';
import { simulateYear } from '../model/year';
import { differences, scenarioLine, summarize } from './compare';
import { applyToScenarios, shareDay } from './controls';
import { TODAY_PARAMS } from './url';

const sum = (p: Params) => summarize(p, simulateDay(p), weight(p), simulateYear(p));
const today = shareDay(TODAY_PARAMS, DEFAULTS);
const row = (rows: ReturnType<typeof differences>, label: string) => {
  const r = rows.find((x) => x.label === label);
  if (!r) throw new Error(`no row "${label}" in ${rows.map((x) => x.label).join(', ')}`);
  return r;
};

describe('compare: Today against your scenario', () => {
  const rows = differences(sum(today), sum(DEFAULTS));

  it('on battery: 6 % → 100 %, +94 pp', () => {
    expect(row(rows, 'On battery (winter weekday)')).toMatchObject({ a: '6 %', b: '100 %', delta: '+94 pp' });
  });

  it('diesel per year, from the estimated 168,000 l: Today 168,000 l, the default B under 500 l, so −168,000 l as the verdict says', () => {
    const r = row(rows, 'Diesel per year (from the estimated 168,000 l)');
    expect(r).toMatchObject({ a: '168,000 l', b: '0 l', delta: '−168,000 l' });
    // The verdict's "Diesel saved: about 168,000 l a year" is the same number.
    const saved = economy(DEFAULTS, simulateYear(DEFAULTS).electricShare).dieselAvoided_L;
    expect(Math.round(saved / 1000) * 1000).toBe(168_000);
  });

  it('a scenario that is not Today burns the estimated 168,000 l × (1 − its electric share), rounded to 1,000 l', () => {
    const half = withModules(DEFAULTS, 80);
    const s = sum(half);
    expect(s.dieselPerYear_L).toBeCloseTo(168_000 * (1 - simulateYear(half).electricShare), 6);
    const r = row(differences(sum(today), s), 'Diesel per year (from the estimated 168,000 l)');
    expect(r.b).toMatch(/^\d{1,3}(,\d{3})? l$/);
    expect(r.b.replace(/\D/g, '').endsWith('000')).toBe(true);
  });

  it('Today is the estimated 168,000 l, not its simulated year', () => {
    expect(sum(today).dieselPerYear_L).toBe(168_000);
  });

  it('has the eight rows of the difference line, in order', () => {
    expect(rows.map((r) => r.label)).toEqual([
      'On battery (winter weekday)',
      'Diesel per day',
      'Diesel per year (from the estimated 168,000 l)',
      'Added weight',
      'Draught',
      'Lowest battery',
      'Charging per day',
      'Late departures'
    ]);
  });

  it("a note under the yearly diesel row only when a speed is not today's 10.5 kn", () => {
    const yearly = (a: Params, b: Params) => row(differences(sum(a), sum(b)), 'Diesel per year (from the estimated 168,000 l)');
    expect(yearly(today, DEFAULTS).note).toBeUndefined();
    expect(yearly(today, { ...DEFAULTS, cruiseSpeed_kn: 9 }).note).toBe("logged at today's 10.5 kn timetable");
    expect(yearly({ ...today, cruiseSpeed_kn: 8 }, DEFAULTS).note).toBe("logged at today's 10.5 kn timetable");
    expect(differences(sum(DEFAULTS), { ...sum(DEFAULTS), speed_kn: 9 }).filter((r) => r.note)).toHaveLength(1);
  });

  it('weight and draught: Today adds nothing, 96 modules add 2.1 t and 0.4 cm', () => {
    expect(row(rows, 'Added weight')).toMatchObject({ a: '0.0 t', b: '2.1 t', delta: '+2.1 t' });
    expect(row(rows, 'Draught')).toMatchObject({ a: '2.200 m', b: '2.204 m', delta: '+0.4 cm' });
  });

  it('Today charges nothing by day and sits at its 10 % floor', () => {
    expect(row(rows, 'Charging per day').a).toBe('0 kWh');
    expect(row(rows, 'Lowest battery').a).toBe('10 %');
  });

  it('says "no change" when nothing changes', () => {
    expect(row(rows, 'Late departures')).toMatchObject({ a: '0', b: '0', delta: 'no change' });
    const same = differences(sum(DEFAULTS), sum(DEFAULTS));
    expect(same.every((r) => r.delta === 'no change')).toBe(true);
  });

  it('a smaller B on the non-stop day: 98 % → 82 %, −16 pp with a typographic minus', () => {
    const a = { ...DEFAULTS, dayType: 'non-stop' as const };
    const b = applyToScenarios(a, a, 'modules', 80).b;
    expect(row(differences(sum(a), sum(b)), 'On battery (non-stop)')).toMatchObject({ a: '98 %', b: '82 %', delta: '−16 pp' });
  });

  it('never prints NaN, Infinity or null', () => {
    const slow = applyToScenarios(DEFAULTS, DEFAULTS, 'speed', 2).b;
    for (const r of [...rows, ...differences(sum(today), sum(slow))]) {
      for (const s of [r.a, r.b, r.delta]) expect(s).not.toMatch(/NaN|Infinity|∞|null|undefined/);
    }
  });

  it('summarize carries the scenario: modules, charger and the day', () => {
    const s = sum(DEFAULTS);
    expect(s).toMatchObject({ modules: 96, charger_kW: 1000, day: 'winter weekday', share: 1 });
    expect(sum(today).charger_kW).toBe(39);
  });
});

describe('the key numbers of a half', () => {
  it("Today: 24 PBES modules, the cable overnight only, 10.5 kn", () => {
    expect(scenarioLine(TODAY_PARAMS)).toBe('24 PBES modules · 156 kWh · 39 kW cable, overnight only · 10.5 kn');
  });

  it('your scenario: Corvus modules and the charger at Thyborøn', () => {
    expect(scenarioLine(DEFAULTS)).toBe('96 Corvus modules · 630 kWh · 1000 kW charger at Thyborøn · 10.5 kn');
  });
});
