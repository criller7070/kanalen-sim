import { describe, expect, it } from 'vitest';
import type { Params } from './defaults';
import { V2 as DEFAULTS } from './fixtures';
import { crossing, maxSpeed_kn, propulsionPower_kW, speedChange, speedSweep } from './sailing';

const withKnobs = (over: Partial<Params>): Params => ({ ...DEFAULTS, ...over });

describe('sailing', () => {
  it('propulsion follows the propeller law around the calibration point 187 kW at 7 kn', () => {
    expect(propulsionPower_kW(DEFAULTS, 7)).toBeCloseTo(187, 9);
    expect(propulsionPower_kW(DEFAULTS, 3.5)).toBeCloseTo(187 / 8, 9);
    expect(propulsionPower_kW(withKnobs({ speedExponent: 2.5 }), 14)).toBeCloseTo(187 * Math.pow(2, 2.5), 9);
    expect(propulsionPower_kW(DEFAULTS, 0)).toBe(0);
  });

  it('a crossing is cruise + manoeuvre: 2815 m at 7 kn is 13.03 min, plus 2.5 min', () => {
    const c = crossing(DEFAULTS);
    expect(c.cruiseTime_min).toBeCloseTo(13.03, 2);
    expect(c.time_min).toBeCloseTo(15.53, 2);
  });

  it('energy per crossing = cruise + manoeuvre + hotel load for the whole crossing', () => {
    const c = crossing(DEFAULTS);
    expect(c.cruiseEnergy_kWh).toBeCloseTo(40.6, 1); // 187 kW × 13.03 min
    expect(c.manoeuvreEnergy_kWh).toBe(8);
    expect(c.hotelEnergy_kWh).toBeCloseTo(6.47, 2); // 25 kW × 15.53 min
    expect(c.energy_kWh).toBeCloseTo(55.08, 1);
    expect(c.avgPower_kW).toBeCloseTo(212.8, 0); // 55.08 kWh in 15.53 min
  });

  it('sailing slower saves energy but takes longer: 6 kn uses ≈ 46 kWh in ≈ 17.7 min', () => {
    const c = crossing(DEFAULTS, 6);
    expect(c.time_min).toBeCloseTo(17.7, 1);
    expect(c.energy_kWh).toBeCloseTo(45.2, 0);
  });

  it('the installed 748 kW caps the speed at ≈ 11.1 kn; faster requests are flagged and capped', () => {
    expect(maxSpeed_kn(DEFAULTS)).toBeCloseTo(11.11, 2);
    const fast = crossing(DEFAULTS, 13);
    expect(fast.capped).toBe(true);
    expect(fast.power_kW).toBeCloseTo(748, 6);
    expect(fast.speed_kn).toBeCloseTo(11.11, 2);
    expect(crossing(DEFAULTS, 10).capped).toBe(false);
  });

  it('slowing from 8 to 7 kn: −33 % power, +14 % cruise time, −23 % cruise energy (energy per distance ∝ v²)', () => {
    const c = speedChange(3, 8, 7);
    expect(c.power).toBeCloseTo(-0.330, 3);
    expect(c.time).toBeCloseTo(0.143, 3);
    expect(c.energy).toBeCloseTo(-0.234, 3);
  });

  it('the speed sweep covers the speed control, 2–10.5 kn, and energy rises with speed', () => {
    const s = speedSweep(DEFAULTS);
    expect(s[0].speed_kn).toBe(2);
    expect(s.at(-1)!.speed_kn).toBe(10.5);
    expect(s.at(-1)!.energy_kWh).toBeGreaterThan(s[0].energy_kWh);
    expect(s.at(-1)!.time_min).toBeLessThan(s[0].time_min);
  });
});
