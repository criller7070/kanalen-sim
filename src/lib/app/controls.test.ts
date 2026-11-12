import { describe, expect, it } from 'vitest';
import { applyScenario, DEFAULTS } from '../model/defaults';
import { applyToScenarios, setControl, shareDay } from './controls';

describe('controls', () => {
  it('setControl modules goes through withModules', () => expect(setControl(DEFAULTS, 'modules', 120).batteryCapacity_kWh).toBeCloseTo(787.2, 6));

  it('weather recalibrates refPower', () => expect(setControl(DEFAULTS, 'weather', 'calm').refPower_kW).toBeLessThan(DEFAULTS.refPower_kW));

  it('clamps numbers to the control ranges and rounds modules', () => {
    expect(setControl(DEFAULTS, 'modules', 500).batteryModules).toBe(120);
    expect(setControl(DEFAULTS, 'modules', 90.4).batteryModules).toBe(90);
    expect(setControl(DEFAULTS, 'charger', 5).charger_kW).toBe(100);
    expect(setControl(DEFAULTS, 'speed', 0).cruiseSpeed_kn).toBe(2);
    expect(setControl(DEFAULTS, 'speed', Number.NaN)).toBe(DEFAULTS);
  });

  it('ignores unknown day types and weather', () => {
    expect(setControl(DEFAULTS, 'dayType', 'dec-25')).toBe(DEFAULTS);
    expect(setControl(DEFAULTS, 'weather', 'storm')).toBe(DEFAULTS);
  });

  it('shareDay copies the day and the weather, nothing else', () => {
    const b = setControl(setControl(setControl(DEFAULTS, 'dayType', 'non-stop'), 'weather', 'calm'), 'modules', 80);
    const a = shareDay(DEFAULTS, b);
    expect(a.dayType).toBe('non-stop');
    expect(a.weather).toBe('calm');
    expect(a.refPower_kW).toBe(b.refPower_kW);
    expect(a.batteryModules).toBe(DEFAULTS.batteryModules);
  });
});

describe('applyToScenarios', () => {
  const a = applyScenario(DEFAULTS, 'today');

  it('dayType and weather apply to both scenarios; modules only to B', () => {
    const day = applyToScenarios(a, DEFAULTS, 'dayType', 'non-stop');
    expect(day.a.dayType).toBe('non-stop');
    expect(day.a.dayType).toBe(day.b.dayType);
    const calm = applyToScenarios(day.a, day.b, 'weather', 'calm');
    expect(calm.a.weather).toBe('calm');
    expect(calm.a.refPower_kW).toBe(calm.b.refPower_kW);
    const m = applyToScenarios(calm.a, calm.b, 'modules', 80);
    expect(m.b.batteryModules).toBe(80);
    expect(m.a.batteryModules).toBe(a.batteryModules);
  });

  it('charger and speed change only B', () => {
    const r = applyToScenarios(a, DEFAULTS, 'speed', 6);
    expect(r.b.cruiseSpeed_kn).toBe(6);
    expect(r.a).toBe(a);
  });
});
