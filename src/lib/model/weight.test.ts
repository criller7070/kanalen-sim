import { describe, expect, it } from 'vitest';
import { applyScenario, DEFAULTS, withModules } from './defaults';
import { weight } from './weight';

describe('weight & draught', () => {
  it("today's battery: 24 × 93 kg × 1.4 = 3.1248 t installed", () => {
    expect(weight(DEFAULTS).todayBattery_t).toBeCloseTo(3.1248, 4);
  });

  it('96 modules: 6.2496 t new, +3.1248 t, +0.625 cm → 2.2062 m', () => {
    const w = weight(DEFAULTS);
    expect(w.newBattery_t).toBeCloseTo(6.2496, 4);
    expect(w.added_t).toBeCloseTo(3.1248, 4);
    expect(w.extraDraught_cm).toBeCloseTo(0.625, 3);
    expect(w.newDraught_m).toBeCloseTo(2.2062, 4);
    expect(w.withinWeight).toBe(true);
    expect(w.withinDraught).toBe(true);
  });

  it('80 → +2.083 t; 120 → +4.687 t, both inside 6 t', () => {
    expect(weight(withModules(DEFAULTS, 80)).added_t).toBeCloseTo(2.0832, 3);
    const w = weight(withModules(DEFAULTS, 120));
    expect(w.added_t).toBeCloseTo(4.6872, 3);
    expect(w.withinWeight).toBe(true);
  });

  it('the 6 t limit is first broken at 141 modules', () => {
    expect(weight(withModules(DEFAULTS, 140)).withinWeight).toBe(true);
    expect(weight(withModules(DEFAULTS, 141)).withinWeight).toBe(false);
  });

  it('Today adds nothing', () => {
    expect(weight(applyScenario(DEFAULTS, 'today')).added_t).toBeCloseTo(0, 9);
  });

  it('96 modules leave 6 − 3.12 = 2.88 t of weight margin and 19.4 cm of draught margin', () => {
    const w = weight(DEFAULTS);
    expect(w.weightMargin_t).toBeCloseTo(2.8752, 4);
    expect(w.draughtMargin_cm).toBeCloseTo(19.38, 2);
  });

  it('the added weight is 1.95 % of the 160 t payload', () => {
    expect(weight(DEFAULTS).pctOfPayload).toBeCloseTo(1.953, 3);
  });

  it('a battery heavy enough to pass 2.40 m breaks the draught limit but is flagged separately from weight', () => {
    const w = weight({ ...DEFAULTS, draught_m: 2.39, tpc_tPerCm: 1 });
    expect(w.newDraught_m).toBeGreaterThan(2.4);
    expect(w.withinDraught).toBe(false);
    expect(w.draughtMargin_cm).toBeLessThan(0);
    expect(w.withinWeight).toBe(true);
  });
});
