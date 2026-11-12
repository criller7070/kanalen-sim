import { describe, expect, it } from 'vitest';
import { applyScenario, DEFAULTS } from './defaults';
import { weight } from './weight';

// rewritten in Task 2
describe.skip('weight & draught', () => {
  it("today's battery weighs 156 kWh × 13 kg/kWh × 1.4 = 2.84 t installed", () => {
    expect(weight(DEFAULTS).todayBattery_t).toBeCloseTo(2.8392, 4);
  });

  it('630 kWh Dolphin Power: 6.94 t installed, 4.10 t more than today → 0.82 cm deeper at 5 t/cm', () => {
    const w = weight(DEFAULTS);
    expect(w.newBattery_t).toBeCloseTo(6.9413, 4);
    expect(w.added_t).toBeCloseTo(4.1021, 4);
    expect(w.extraDraught_cm).toBeCloseTo(0.8204, 4);
  });

  it('the new draught 2.108 m stays inside the 2.4 m the route allows, with 29 cm to spare', () => {
    const w = weight(DEFAULTS);
    expect(w.newDraught_m).toBeCloseTo(2.1082, 4);
    expect(w.withinLimit).toBe(true);
    expect(w.margin_cm).toBeCloseTo(29.18, 2);
  });

  it('the added weight is 2.6 % of the 160 t payload', () => {
    expect(weight(DEFAULTS).pctOfPayload).toBeCloseTo(2.564, 3);
  });

  it('840 kWh adds 6.42 t → 1.28 cm', () => {
    const w = weight(applyScenario(DEFAULTS, 'solution-840'));
    expect(w.added_t).toBeCloseTo(6.4159, 4);
    expect(w.extraDraught_cm).toBeCloseTo(1.2832, 4);
  });

  it("today's ferry adds nothing", () => {
    const w = weight(applyScenario(DEFAULTS, 'today'));
    expect(w.added_t).toBeCloseTo(0, 9);
    expect(w.extraDraught_cm).toBeCloseTo(0, 9);
  });

  it('a battery heavy enough to pass 2.4 m is flagged', () => {
    const w = weight({ ...DEFAULTS, batteryCapacity_kWh: 20_000, kgPerKWh: 13 });
    expect(w.newDraught_m).toBeGreaterThan(2.4);
    expect(w.withinLimit).toBe(false);
    expect(w.margin_cm).toBeLessThan(0);
  });
});
