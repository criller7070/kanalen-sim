import { describe, expect, it } from 'vitest';
import { applyScenario, DEFAULTS, withModules, type Params } from './defaults';
import { crossing } from './sailing';
import { simulateDay } from './day';
import { weight } from './weight';
import { verdict, warnings } from './verdict';

const today = applyScenario(DEFAULTS, 'today');
const run = (p: Params) => ({ d: simulateDay(p), w: weight(p), c: crossing(p) });

describe('verdict', () => {
  it('default day: verdict "Runs 100 % on battery", 30 crossings, 0 l', () => {
    const d = simulateDay(DEFAULTS);
    const v = verdict(DEFAULTS, d, weight(DEFAULTS));
    expect(v.state).toBe('battery');
    expect(v.headline).toBe('Runs 100 % on battery');
    expect(v.crossings).toBe(30);
    expect(v.dieselLitres).toBe(0);
    expect(v.firstDiesel_min).toBeNull();
    expect(v.broken).toEqual([]);
  });

  it('verdict for Today: amber, 6 %, diesel time known', () => {
    const v = verdict(today, simulateDay(today), weight(today));
    expect(v.state).toBe('diesel');
    expect(v.headline).toBe('Runs 6 % on battery');
    expect(v.firstDiesel_min).not.toBeNull();
    expect(v.dieselLitres).toBeGreaterThan(0);
  });

  it('99.6 % never reads as 100 %', () => {
    const p = withModules(DEFAULTS, 96);
    const d = simulateDay(p, { dayType: 'non-stop' });
    const v = verdict(p, { ...d, totals: { ...d.totals, electricShare: 0.996, diesel_kWh: 5 } }, weight(p));
    expect(v.headline).toBe('Runs 99 % on battery');
  });

  it('over 6 t is infeasible and says which limit', () => {
    const p = withModules(DEFAULTS, 141);
    const v = verdict(p, simulateDay(p), weight(p));
    expect(v.state).toBe('infeasible');
    expect(v.headline).toBe('Not feasible: over the 6 t extra-weight limit');
    expect(v.broken).toEqual(['weight']);
  });

  it('over the draught limit is infeasible too, and weight is named first when both are broken', () => {
    const draughtOnly = { ...DEFAULTS, draught_m: 2.39, tpc_tPerCm: 1 };
    const a = verdict(draughtOnly, simulateDay(draughtOnly), weight(draughtOnly));
    expect(a.headline).toBe('Not feasible: over the 2.40 m maximum draught');
    expect(a.broken).toEqual(['draught']);
    const both = { ...withModules(DEFAULTS, 141), draught_m: 2.39, tpc_tPerCm: 1 };
    const b = verdict(both, simulateDay(both), weight(both));
    expect(b.headline).toBe('Not feasible: over the 6 t extra-weight limit');
    expect(b.broken).toEqual(['weight', 'draught']);
  });
});

describe('warnings', () => {
  it('the default day has none', () => {
    const { d, w, c } = run(DEFAULTS);
    expect(warnings(DEFAULTS, d, w, c)).toEqual([]);
  });

  it('Today: battery too low with the clock time diesel starts, and no rush-hour warning because it never charges by day', () => {
    const { d, w, c } = run(today);
    const ws = warnings(today, d, w, c);
    const low = ws.find((x) => x.id === 'battery-low')!;
    expect(low.level).toBe('amber');
    expect(low.text).toMatch(/^Battery too low for the next crossing: diesel from \d\d:\d\d$/);
    expect(ws.map((x) => x.id)).not.toContain('rush-charging');
  });

  it('a weak charger warns about the short charging window in rush hours', () => {
    const p = { ...withModules(DEFAULTS, 80), charger_kW: 100 };
    const { d, w, c } = run(p);
    expect(d.totals.dieselLitres).toBeGreaterThan(0);
    expect(warnings(p, d, w, c).find((x) => x.id === 'rush-charging')!.text).toBe('Less than 8 min to charge at Thyborøn in rush hours');
  });

  it('over the limits: red warnings with the limit values', () => {
    const p = { ...withModules(DEFAULTS, 141), draught_m: 2.39, tpc_tPerCm: 1 };
    const { d, w, c } = run(p);
    expect(warnings(p, d, w, c).filter((x) => x.level === 'red').map((x) => x.text)).toEqual([
      'Over the 6 t extra-weight limit',
      'Over the 2.40 m maximum draught'
    ]);
  });

  it('a speed above what the motors can give is flagged with the motor power', () => {
    const p = { ...DEFAULTS, maxPropulsion_kW: 300 };
    const { d, w, c } = run(p);
    expect(c.capped).toBe(true);
    expect(warnings(p, d, w, c).find((x) => x.id === 'speed-cap')!.text).toBe('Speed needs more than the 300 kW the motors can give');
  });
});
