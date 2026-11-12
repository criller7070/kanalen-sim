import { describe, expect, it } from 'vitest';
import { applyScenario, type Params } from './defaults';
import { V2 as DEFAULTS, V2_840 } from './fixtures';
import { charging, socLimits_kWh } from './charging';

const withKnobs = (over: Partial<Params>): Params => ({ ...DEFAULTS, ...over });

describe('battery & charging', () => {
  it('the battery is used between 10 % and 90 %: 630 kWh → 63 … 567 kWh', () => {
    expect(socLimits_kWh(DEFAULTS)).toEqual({ min: 63, max: 567, usable: 504 });
  });

  it('a min SOC above the max SOC leaves nothing usable instead of a negative range', () => {
    const l = socLimits_kWh(withKnobs({ socMin_pct: 95, socMax_pct: 90 }));
    expect(l.usable).toBe(0);
    expect(l.max).toBe(l.min);
  });

  it('charging power used = min(charger, max C × capacity): 630 kWh at 1.5 C takes 945 of the 1000 kW', () => {
    const c = charging(DEFAULTS);
    expect(c.power_kW).toBe(945);
    expect(c.cLimited).toBe(true);
    expect(c.cRate).toBeCloseTo(1.5, 9);
  });

  it('840 kWh takes the full 1000 kW', () => {
    const c = charging(V2_840);
    expect(c.power_kW).toBe(1000);
    expect(c.cLimited).toBe(false);
  });

  it('while docked, 60 kW of the charging power feeds the quay load and the rest goes into the battery', () => {
    expect(charging(DEFAULTS).intoBattery_kW).toBe(885);
    expect(charging(withKnobs({ charger_kW: 40 })).intoBattery_kW).toBe(0);
  });

  it('current at 800 V DC is I = P / V = 1181 A, well inside the ZPP800 limits', () => {
    const c = charging(DEFAULTS);
    expect(c.current_A).toBeCloseTo(1181.25, 2);
    expect(c.overCurrent).toBe(false);
    expect(c.overVoltage).toBe(false);
  });

  it('flags a current above 5520 A and a voltage above 1500 V', () => {
    expect(charging(withKnobs({ charger_kW: 5000, batteryCapacity_kWh: 4000, chargeVoltage_V: 800 })).overCurrent).toBe(true);
    expect(charging(withKnobs({ chargeVoltage_V: 1600 })).overVoltage).toBe(true);
  });

  it('the grid has to deliver the charging power ÷ 0.92', () => {
    expect(charging(DEFAULTS).grid_kW).toBeCloseTo(1027.2, 1);
  });

  it("today's cable is only connected overnight: nothing at daytime stops, 39 kW at night", () => {
    const c = charging(applyScenario(DEFAULTS, 'today'));
    expect(c.dayPower_kW).toBe(0);
    expect(c.nightPower_kW).toBe(39);
    expect(charging(DEFAULTS).dayPower_kW).toBe(945);
  });
});
