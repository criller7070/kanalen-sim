import { describe, expect, it } from 'vitest';
import { applyScenario, DEFAULTS } from './defaults';
import { batterySweep, chargerSweep, lateSpeeds, plateau } from './whatif';

describe('battery sweep', () => {
  it('21 points, plateau reached by 120 on a non-stop day, all inside 6 t', () => {
    const s = batterySweep({ ...DEFAULTS, dayType: 'non-stop' });
    expect(s).toHaveLength(21);
    expect(s[0].modules).toBe(80);
    expect(s.at(-1)!.modules).toBe(120);
    expect(plateau(s)?.modules).toBeLessThanOrEqual(120);
    expect(s.every((x) => x.withinWeight)).toBe(true);
  });

  it('more modules never carry fewer crossings on battery, and add more weight', () => {
    const s = batterySweep({ ...DEFAULTS, dayType: 'non-stop' });
    for (let i = 1; i < s.length; i++) {
      expect(s[i].electricShare).toBeGreaterThanOrEqual(s[i - 1].electricShare - 1e-9);
      expect(s[i].tripsOnBattery).toBeGreaterThanOrEqual(s[i - 1].tripsOnBattery);
      expect(s[i].added_t).toBeGreaterThan(s[i - 1].added_t);
    }
  });

  it('the winter weekday is 100 % on battery at every module count', () => {
    const s = batterySweep(DEFAULTS);
    expect(s.every((x) => x.electricShare === 1 && x.tripsOnBattery === 15)).toBe(true);
    expect(plateau(s)?.modules).toBe(80);
  });
});

describe('charger sweep', () => {
  it('marks where the battery C-rate caps charging (96 modules: above 882 kW into the battery + 60 kW quay load)', () => {
    const s = chargerSweep(DEFAULTS);
    expect(s).toHaveLength(19);
    expect(s.find((x) => x.charger_kW === 950)!.cLimited).toBe(true);
    expect(s.find((x) => x.charger_kW === 900)!.cLimited).toBe(false);
  });

  it('Today charges by cable overnight only, so the charger size changes nothing by day', () => {
    const s = chargerSweep(applyScenario(DEFAULTS, 'today'));
    expect(new Set(s.map((x) => x.electricShare)).size).toBe(1);
  });
});

describe('plateau', () => {
  it('is the first point within 0.001 of the best share', () => {
    const pts = [{ electricShare: 0.5 }, { electricShare: 0.9991 }, { electricShare: 1 }];
    expect(plateau(pts)).toBe(pts[1]);
  });

  it('is null for an empty sweep', () => {
    expect(plateau([])).toBeNull();
  });
});

describe('speed sweep', () => {
  it('speeds below the timetable limit are flagged late', () => {
    const late = lateSpeeds(DEFAULTS);
    expect(late).toContain(2);
    expect(late).not.toContain(10.5);
  });

  it('the late speeds are the slow end of the control, with no gaps', () => {
    const late = lateSpeeds(DEFAULTS);
    expect(late[0]).toBe(2);
    expect(Math.max(...late)).toBeLessThan(7);
    for (let i = 1; i < late.length; i++) expect(late[i]).toBeCloseTo(late[i - 1] + 0.5, 9);
  });
});

describe('what the sweeps carry for the charts', () => {
  it('every battery point says how many round trips there are, so trips on battery can be a share', () => {
    const s = batterySweep(DEFAULTS);
    expect(s.every((x) => x.trips === 15)).toBe(true);
  });

  it('every charger point gives the charging power, capped where the battery limits it', () => {
    const s = chargerSweep(DEFAULTS);
    const at = (kW: number) => s.find((x) => x.charger_kW === kW)!;
    expect(at(500).power_kW).toBe(500);
    expect(at(1000).power_kW).toBeCloseTo(1.4 * DEFAULTS.batteryCapacity_kWh + DEFAULTS.quayPower_kW, 0);
    expect(at(1000).cLimited).toBe(true);
    expect(at(500).intoBattery_kW).toBe(440);
    expect(at(1000).intoBattery_kW).toBeCloseTo(1.4 * DEFAULTS.batteryCapacity_kWh, 0);
  });
});
