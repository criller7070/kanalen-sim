import { describe, expect, it } from 'vitest';
import { DEFAULTS } from '../model/defaults';
import { setControl, shareDay } from './controls';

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
