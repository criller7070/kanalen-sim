import { describe, expect, it } from 'vitest';
import { applyScenario, DEFAULTS, withModules } from './defaults';
import { weight } from './weight';

describe('weight & draught', () => {
  it("today's battery: 24 × 93 kg = 2.232 t, the module mass alone", () => {
    expect(weight(DEFAULTS).todayBattery_t).toBeCloseTo(2.232, 4);
  });

  it('96 modules: 96 × 45.5 kg = 4.368 t new, +2.136 t, +0.427 cm → 2.2043 m', () => {
    const w = weight(DEFAULTS);
    expect(w.newBattery_t).toBeCloseTo(4.368, 4);
    expect(w.added_t).toBeCloseTo(2.136, 4);
    expect(w.extraDraught_cm).toBeCloseTo(0.4272, 4);
    expect(w.newDraught_m).toBeCloseTo(2.2043, 4);
    expect(w.withinWeight).toBe(true);
    expect(w.withinDraught).toBe(true);
  });

  it('80 → +1.408 t; 120 → +3.228 t, both inside 6 t', () => {
    expect(weight(withModules(DEFAULTS, 80)).added_t).toBeCloseTo(1.408, 4);
    const w = weight(withModules(DEFAULTS, 120));
    expect(w.added_t).toBeCloseTo(3.228, 4);
    expect(w.withinWeight).toBe(true);
  });

  it('the 6 t limit is first broken at 181 modules', () => {
    expect(weight(withModules(DEFAULTS, 180)).withinWeight).toBe(true);
    expect(weight(withModules(DEFAULTS, 181)).withinWeight).toBe(false);
  });

  it('Today adds nothing', () => {
    expect(weight(applyScenario(DEFAULTS, 'today')).added_t).toBeCloseTo(0, 9);
  });

  it('96 modules leave 6 − 2.136 = 3.864 t of weight margin and 19.6 cm of draught margin', () => {
    const w = weight(DEFAULTS);
    expect(w.weightMargin_t).toBeCloseTo(3.864, 4);
    expect(w.draughtMargin_cm).toBeCloseTo(19.57, 2);
  });

  it('the added weight is 1.34 % of the 160 t payload', () => {
    expect(weight(DEFAULTS).pctOfPayload).toBeCloseTo(1.335, 3);
  });

  it('a battery heavy enough to pass 2.40 m breaks the draught limit but is flagged separately from weight', () => {
    const w = weight({ ...DEFAULTS, draught_m: 2.39, tpc_tPerCm: 1 });
    expect(w.newDraught_m).toBeGreaterThan(2.4);
    expect(w.withinDraught).toBe(false);
    expect(w.draughtMargin_cm).toBeLessThan(0);
    expect(w.withinWeight).toBe(true);
  });
});
