import { describe, expect, it } from 'vitest';
import { DEFAULTS } from './defaults';
import { simulateDay } from './day';
import { crossing } from './sailing';
import { emergency, LEGAL_CHECKS } from './emergency';

describe('emergency figures', () => {
  it('fuel tank unknown → endurance null, not verified; 96 modules windy has 5 spare crossings at the low point', () => {
    const e = emergency(DEFAULTS, simulateDay(DEFAULTS));
    expect(e.endurance_h).toBeNull();
    expect(e.verified).toBe(false);
    expect(e.target_h).toBe(8);
    expect(e.unscheduledAtLowest).toBe(5);
  });

  it('with a tank volume the endurance is tank ÷ litres per hour', () => {
    const e = emergency({ ...DEFAULTS, fuelTank_L: 1000 }, simulateDay(DEFAULTS));
    expect(e.endurance_h).toBeCloseTo(1000 / e.dieselPerHour_L, 6);
    expect(e.verified).toBe(true);
  });

  it('diesel per hour = the crossing average power × 0.257 l/kWh (windy: about 79 l/h)', () => {
    const e = emergency(DEFAULTS, simulateDay(DEFAULTS));
    expect(e.dieselPerHour_L).toBeCloseTo(crossing(DEFAULTS).avgPower_kW * DEFAULTS.litresPerKWh, 6);
    expect(e.dieselPerHour_L).toBeGreaterThan(75);
    expect(e.dieselPerHour_L).toBeLessThan(85);
  });

  it('after the last arrival the battery has the same reserve as the day ended with', () => {
    const d = simulateDay(DEFAULTS);
    const e = emergency(DEFAULTS, d);
    expect(e.unscheduledAfterLast).toBe(Math.floor((d.totals.endSoc_kWh - d.limits.min) / d.crossing.energy_kWh));
    expect(e.unscheduledAfterLast).toBeGreaterThanOrEqual(e.unscheduledAtLowest);
  });

  it('a battery at its 10 % floor has no spare crossings, never a negative number', () => {
    const today = { ...DEFAULTS, batteryModules: 24, batteryCapacity_kWh: 156, charger_kW: 39, daytimeCharging: false };
    const e = emergency(today, simulateDay(today));
    expect(e.unscheduledAtLowest).toBe(0);
    expect(e.unscheduledAfterLast).toBeGreaterThanOrEqual(0);
  });

  it('notes carry the group target and the generator, with the verify flag', () => {
    const e = emergency(DEFAULTS, simulateDay(DEFAULTS));
    expect(e.notes).toContain('Group target: no legal source found; Lemvig Q&A says no requirement');
    expect(e.notes).toContain('Generator per Drive spec: Scania DI13 071M, 368 kW; ferry manager said 5-cylinder Scania (verify)');
  });
});

describe('what the rules require', () => {
  it('lists the three DMA checks: only the emergency power class is not verified', () => {
    expect(LEGAL_CHECKS).toHaveLength(3);
    expect(LEGAL_CHECKS.map((c) => c.status)).toEqual(['not verified', 'unchanged', 'unchanged']);
    expect(LEGAL_CHECKS.every((c) => c.source === 'DMA Notice D II-1 D (EU Directive 2009/45/EC)')).toBe(true);
    expect(LEGAL_CHECKS[0].requirement).toContain('12 h');
    expect(LEGAL_CHECKS[1].requirement).toContain('30 min');
  });
});
