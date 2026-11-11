import { describe, expect, it } from 'vitest';
import { applyPreset, chemistryValues, DEFAULTS, PRESETS, type Params } from './defaults';
import {
  annuity,
  capex,
  charger,
  crossing,
  economy,
  formatTime,
  maxSpeed_kn,
  parseTime,
  propulsionPower_kW,
  sailing,
  simulateDay,
  speedChange,
  thyboronDepartures,
  weight
} from './model';

/** The acceptance-test setup: defaults, Winter Mon–Fri, no connection time. */
const base: Params = { ...DEFAULTS, dayType: 'winter-weekday', connectionTime_s: 0 };
const withKnobs = (over: Partial<Params>): Params => ({ ...base, ...over });
const share = (p: Params) => simulateDay(p).totals.electricShare * 100;

describe('acceptance tests', () => {
  it('1. crossing ≈ 12 min and ≈ 90 kWh at defaults', () => {
    const s = sailing(base);
    expect(s.ta.crossingTime_min).toBeGreaterThan(11.5);
    expect(s.ta.crossingTime_min).toBeLessThan(12.5);
    expect(s.ta.energy_kWh).toBeGreaterThan(87);
    expect(s.ta.energy_kWh).toBeLessThan(93);
    expect(s.at.energy_kWh).toBeCloseTo(s.ta.energy_kWh, 9);
  });

  it('2. P(10)/P(8) ≈ 1.95 and cruise energy 8 vs 10 kn ≈ 0.64', () => {
    expect(propulsionPower_kW(base, 10) / propulsionPower_kW(base, 8)).toBeCloseTo(1.95, 2);
    const e8 = crossing(base, 8, 'TA').cruiseEnergy_kWh;
    const e10 = crossing(base, 10, 'TA').cruiseEnergy_kWh;
    expect(e8 / e10).toBeCloseTo(0.64, 2);
  });

  it('3. today (156 kWh, 45 kVA Thyborøn) → electric share ≈ 10 %', () => {
    expect(share(base)).toBeGreaterThanOrEqual(8);
    expect(share(base)).toBeLessThanOrEqual(12);
  });

  it('4. 500 kWh + 750 kVA Thyborøn only → ≈ 94 %', () => {
    const s = share(withKnobs({ batteryCapacity_kWh: 500, thyboron_kVA: 750 }));
    expect(s).toBeGreaterThanOrEqual(91);
    expect(s).toBeLessThanOrEqual(97);
  });

  it('5. 1000 kWh + 750 kVA Thyborøn only → ≈ 100 %', () => {
    expect(share(withKnobs({ batteryCapacity_kWh: 1000, thyboron_kVA: 750 }))).toBeGreaterThan(99.5);
  });

  it('6. 500 kWh + 500 kVA at both quays → ≈ 100 %', () => {
    const p = withKnobs({ batteryCapacity_kWh: 500, thyboron_kVA: 500, aggerOn: true, agger_kVA: 500 });
    expect(share(p)).toBeGreaterThan(99.5);
  });

  it('7. 1000 kWh LTO adds ≈ 15.2 t → ≈ 3.6 cm at TPC 4.2', () => {
    const w = weight(withKnobs({ batteryCapacity_kWh: 1000, ...chemistryValues('lto') }));
    expect(w.net_t).toBeCloseTo(15.2, 1);
    expect(w.draught_cm).toBeCloseTo(3.6, 1);
  });
});

describe('sailing', () => {
  it('slowing 10 → 8 kn: −49 % power, +25 % time, ≈ −36 % cruise energy', () => {
    const c = speedChange(3, 10, 8);
    expect(c.power).toBeCloseTo(-0.488, 3);
    expect(c.time).toBeCloseTo(0.25, 9);
    expect(c.energy).toBeCloseTo(-0.36, 9);
  });

  it('max achievable speed matches the installed 748 kW', () => {
    expect(propulsionPower_kW(base, maxSpeed_kn(base))).toBeCloseTo(748, 6);
    expect(maxSpeed_kn(base)).toBeCloseTo(9.5, 1);
    expect(crossing(base, 10, 'TA').overPower).toBe(true);
  });

  it('a current speeds up one direction and slows the other', () => {
    const p = withKnobs({ current_kn: 2 });
    expect(crossing(p, 8, 'TA').sog_kn).toBe(10);
    expect(crossing(p, 8, 'AT').sog_kn).toBe(6);
    expect(crossing(p, 8, 'AT').crossingTime_min).toBeGreaterThan(crossing(p, 8, 'TA').crossingTime_min);
    expect(crossing(withKnobs({ current_kn: 3 }), 3.4, 'AT').sogTooLow).toBe(true);
  });
});

describe('charging', () => {
  it('power into battery = min(kVA·pf·eff, maxC·capacity)', () => {
    const c = charger(withKnobs({ thyboron_kVA: 750, batteryCapacity_kWh: 500, maxC: 0.7 }), 'thyboron');
    expect(c.intoBattery_kW).toBeCloseTo(350, 9);
    expect(c.cLimited).toBe(true);
    const free = charger(withKnobs({ thyboron_kVA: 750, batteryCapacity_kWh: 500, maxC: 2 }), 'thyboron');
    expect(free.intoBattery_kW).toBeCloseTo(750 * 0.95 * 0.92, 9);
    expect(free.dockedIntoBattery_kW).toBeCloseTo((750 * 0.95 - 40) * 0.92, 9);
  });

  it('connector current: DC I = P/V, AC I = P/(√3·V·pf)', () => {
    const dc = charger(withKnobs({ thyboron_kVA: 1000, voltage_V: 1000 }), 'thyboron');
    expect(dc.current_A).toBeCloseTo(950, 6);
    expect(dc.cables).toBe(2);
    const ac = charger(withKnobs({ thyboron_kVA: 1000, voltage_V: 400, currentType: 'AC' }), 'thyboron');
    expect(ac.current_A).toBeCloseTo(1_000_000 / (Math.sqrt(3) * 400), 6);
    const huge = charger(withKnobs({ thyboron_kVA: 3000, voltage_V: 400 }), 'thyboron');
    expect(huge.overContinuous).toBe(true);
  });

  it('a switched-off charger delivers nothing', () => {
    const c = charger(withKnobs({ aggerOn: false, agger_kVA: 750 }), 'agger');
    expect(c.active).toBe(false);
    expect(c.intoBattery_kW).toBe(0);
  });
});

describe('timetable & day simulation', () => {
  it('parses and formats times', () => {
    expect(parseTime('06:40')).toBe(400);
    expect(Number.isNaN(parseTime('25:00'))).toBe(true);
    expect(formatTime(400)).toBe('06:40');
    expect(formatTime(24 * 60 + 5)).toBe('00:05');
  });

  it('builds a custom timetable from first/last/headway', () => {
    const deps = thyboronDepartures(withKnobs({ dayType: 'custom', customFirst: '06:00', customLast: '08:00', customHeadway_min: 30 }));
    expect(deps).toEqual([360, 390, 420, 450, 480]);
    expect(thyboronDepartures(withKnobs({ dayType: 'custom', customFirst: '09:00', customLast: '08:00' }))).toEqual([]);
  });

  it('Winter Mon–Fri has 30 crossings and starts full', () => {
    const d = simulateDay(base);
    expect(d.totals.crossings).toBe(30);
    expect(d.legs[0].socDep_pct).toBeCloseTo(90, 9);
    expect(d.legs[1].scheduled - d.legs[0].scheduled).toBe(20);
    expect(d.totals.minSoc_pct).toBeCloseTo(10, 6);
  });

  it('SOC never leaves the socMin–socMax band', () => {
    const d = simulateDay(withKnobs({ batteryCapacity_kWh: 500, thyboron_kVA: 750, aggerOn: true, agger_kVA: 750 }));
    for (const pt of d.soc) {
      expect(pt.soc_pct).toBeGreaterThanOrEqual(10 - 1e-9);
      expect(pt.soc_pct).toBeLessThanOrEqual(90 + 1e-9);
    }
  });

  it('energy balance: demand = diesel + battery out + shore load (all in kWh)', () => {
    const p = withKnobs({ batteryCapacity_kWh: 500, thyboron_kVA: 750 });
    const t = simulateDay(p).totals;
    const shore = t.shoreToLoad_kWh.thyboron + t.shoreToLoad_kWh.agger;
    expect(t.diesel_kWh + t.discharged_kWh + shore).toBeCloseTo(t.demand_kWh, 6);
  });

  it('a too-slow ferry runs late and is flagged', () => {
    const d = simulateDay(withKnobs({ cruiseSpeed_kn: 4 }));
    expect(d.totals.noDockTime).toBeGreaterThan(0);
    expect(d.totals.maxLate_min).toBeGreaterThan(0);
    expect(d.suggestedHeadway_min).toBeGreaterThanOrEqual(45);
  });

  it('slow-when-slack uses the slow speed only in hourly service', () => {
    const d = simulateDay(withKnobs({ slowWhenSlack: true, slowSpeed_kn: 7 }));
    const at = (hhmm: string) => d.legs.find((l) => l.scheduled === parseTime(hhmm) && l.direction === 'TA')!;
    expect(at('06:00').speed_kn).toBe(8); // 40-min peak
    expect(at('09:00').speed_kn).toBe(7); // hourly
    expect(at('18:00').speed_kn).toBe(7); // last trip
  });

  it('checks whether the overnight charge is long enough', () => {
    expect(simulateDay(base).overnight.ok).toBe(true);
    const off = simulateDay(withKnobs({ thyboronOn: false }));
    expect(off.overnight.ok).toBe(false);
  });
});

describe('economy', () => {
  it('annuity matches the textbook formula', () => {
    expect(annuity(1_000_000, 0.03, 15)).toBeCloseTo(83_766.6, 0);
    expect(annuity(1_500, 0, 15)).toBe(100);
  });

  it("today's ferry costs nothing extra and saves nothing", () => {
    const e = economy(base);
    expect(e.capex.total_kr).toBe(0);
    expect(e.netAnnual_kr).toBeCloseTo(0, 6);
    expect(e.dieselSaved_L).toBeCloseTo(0, 6);
  });

  it('the recommended preset saves diesel and has a finite payback', () => {
    const p = applyPreset(base, PRESETS.find((x) => x.id === 'recommended')!);
    const e = economy(p);
    expect(e.dieselSaved_L).toBeGreaterThan(0);
    expect(e.co2Saved_t).toBeGreaterThan(0);
    expect(e.capex.quays.agger.upgraded).toBe(true);
    expect(e.capex.battery_kr).toBeCloseTo(500 * 700 * 7.46, 6);
    expect(Number.isFinite(e.payback_years)).toBe(true);
    expect(e.scenario.days).toBe(365);
  });

  it('slow-when-slack is credited to the scenario, not the baseline', () => {
    const rec = economy(applyPreset(base, PRESETS.find((x) => x.id === 'recommended')!));
    const slow = economy(applyPreset(base, PRESETS.find((x) => x.id === 'slow-slack')!));
    expect(slow.today.diesel_kWh).toBeCloseTo(rec.today.diesel_kWh, 6);
    expect(slow.opSaving_kr).toBeGreaterThan(rec.opSaving_kr);
  });

  it('CAPEX: grant reduces the financed amount', () => {
    const cx = capex(applyPreset(base, PRESETS[1]));
    expect(cx.net_kr).toBeCloseTo(cx.total_kr * 0.75, 6);
  });
});

describe('presets', () => {
  it('apply their chemistry values', () => {
    const p = applyPreset(base, PRESETS.find((x) => x.id === 'recommended')!);
    expect(p.chemistry).toBe('nca-power');
    expect(p.maxC).toBe(1.5);
    expect(p.kgPerKWh).toBe(7.9);
    expect(p.dieselPrice_krPerL).toBe(base.dieselPrice_krPerL);
  });

  it('the "Today" preset reproduces the defaults', () => {
    const p = applyPreset({ ...base, batteryCapacity_kWh: 900, agger_kVA: 300, aggerOn: true }, PRESETS[0]);
    expect(p).toEqual(base);
  });
});
