/**
 * Acceptance tests from the spec (§7.6), with the windy defaults unless stated.
 * They pin the model to the numbers the group has seen. Numbering follows the spec.
 */
import { describe, expect, it } from 'vitest';
import { applyScenario, DEFAULTS, NOE_2026, withModules, withWeather, type Params } from './defaults';
import { V2 } from './fixtures';
import { crossing, propulsionPower_kW } from './sailing';
import { simulateDay } from './day';
import { simulateYear } from './year';
import { weight } from './weight';
import { scheduleRows } from './schedule';
import { formatTime } from './timetable';
import { economy } from './economy';

const within = (a: number, t: number, tol: number) => {
  expect(a).toBeGreaterThanOrEqual(t - tol);
  expect(a).toBeLessThanOrEqual(t + tol);
};
const today = applyScenario(DEFAULTS, 'today');
const mods = (n: number): Params => withModules(DEFAULTS, n);

describe('acceptance (spec §7.6)', () => {
  it('1. 10.5 kn over 1.6 nm: 11.6 min; calm 40, normal 51.3, windy 60 kWh', () => {
    within(crossing(DEFAULTS).time_min, 11.64, 0.1);
    within(crossing(withWeather(DEFAULTS, 'calm')).energy_kWh, 40, 0.2);
    within(crossing(withWeather(DEFAULTS, 'normal')).energy_kWh, 51.3, 0.2);
    within(crossing(DEFAULTS).energy_kWh, 60, 0.2);
  });

  it('2. windy at 9 kn: 13.2 min, 48.1 kWh; P(9)/P(10.5) = 0.630', () => {
    const c = crossing(DEFAULTS, 9);
    within(c.time_min, 13.2, 0.1);
    within(c.energy_kWh, 48.1, 0.5);
    within(propulsionPower_kW(DEFAULTS, 9) / propulsionPower_kW(DEFAULTS, 10.5), 0.63, 0.005);
  });

  it('3. Today: winter weekday 5.7 % on battery; normal year = the estimated 168,000 l; windy year ≈ 191,800 l', () => {
    within(simulateDay(today).totals.electricShare, 0.057, 0.005);
    within(simulateYear(withWeather(today, 'normal')).dieselLitres, 168_000, 1_000);
    within(simulateYear(today).dieselLitres, 191_800, 1_500);
  });

  it('4. 96 modules, 1 MW, winter weekday: 100 %, lowest return 377.7 kWh, +108.1 kWh per rush stop', () => {
    const d = simulateDay(DEFAULTS);
    expect(d.totals.electricShare).toBe(1);
    within(d.totals.minArrivalThyboron_kWh, 377.7, 2);
    // The lowest return to Thyborøn is at the end of the morning and the evening rush: 08:32 and 17:32.
    const lowest = scheduleRows(DEFAULTS, d).filter((r) => r.lowest);
    expect(lowest.map((r) => formatTime(r.arriveThyboron))).toEqual(['08:32', '17:32']);
    // Every rush-hour stop (trips 1–3 and 11–13) puts +108.1 kWh into the battery: 1.4 C, with the quay load on top.
    for (const i of [0, 1, 2, 10, 11, 12]) within(d.trips[i].charged_kWh, 108.1, 1);
  });

  it('5. non-stop day on battery: 80 → 82.5 %, 96 → 97.8 %, 120 → 100 %', () => {
    const s = (n: number) => simulateDay(mods(n), { dayType: 'non-stop' }).totals.electricShare;
    within(s(80), 0.825, 0.01);
    within(s(96), 0.978, 0.01);
    within(s(120), 1, 1e-9);
  });

  it('6. whole year on battery: 80 → 98.6 %, 96 → 99.8 %, 120 → 100 %', () => {
    const y = (n: number) => simulateYear(mods(n)).electricShare;
    within(y(80), 0.986, 0.003);
    within(y(96), 0.998, 0.003);
    within(y(120), 1, 1e-9);
  });
  it('7. weight, module mass only: today 2.232 t; 96 modules +2.14 t, +0.43 cm, 2.204 m; 80 → +1.41 t; 120 → +3.23 t; 6 t limit first broken at 181', () => {
    within(weight(DEFAULTS).todayBattery_t, 2.232, 0.001);
    const w = weight(DEFAULTS);
    within(w.newBattery_t, 4.368, 0.001);
    within(w.added_t, 2.14, 0.01);
    within(w.extraDraught_cm, 0.43, 0.01);
    within(w.newDraught_m, 2.204, 0.001);
    within(weight(mods(80)).added_t, 1.41, 0.01);
    const w120 = weight(mods(120));
    within(w120.added_t, 3.23, 0.01);
    expect(w120.withinWeight).toBe(true);
    expect(weight(mods(180)).withinWeight).toBe(true);
    expect(weight(mods(181)).withinWeight).toBe(false);
  });
  it('8. economy at 96 modules: no price has a source, so no kroner figure; 167,000 l saved; regression 19.29 M kr', () => {
    const e = economy(DEFAULTS);
    // Every line is null except the tower, the group's labelled estimate.
    for (const [k, v] of Object.entries(e.investment)) if (k !== 'connectorTower_kr') expect(v, k).toBeNull();
    expect(e.electricity_kr).toBeNull();
    expect(e.payback_years).toBeNull();
    expect(e.perCar_kr).toBeNull();
    within(e.dieselAvoided_L, 167_000, 1_000);
    // Regression check against v2's spreadsheet only: v2's numbers and prices are never a default.
    const v2 = economy({ ...withModules(V2, 96), batteryPrice_eurPerKWh: 700, dieselPrice_krPerL: 8 });
    within(v2.investment.total_kr! / 1e6, 19.29, 0.1);
  });
  it("9. sourced factors: CO₂ from Energistyrelsen, the euro from Nationalbanken; NOE's grid prices wait for the level; the ZPP800 at 6 × the ZPP500MCS quote", () => {
    within(DEFAULTS.co2Diesel_kgPerL, 2.635, 0.001); // 0.267 kg/kWh × 9.87 kWh/l
    expect(DEFAULTS.co2Grid_kgPerKWh).toBe(0.0693); // DK1, 2026
    expect(DEFAULTS.eurToDkk).toBe(7.46038);
    expect(NOE_2026.connection.aLav_krPerMVA).toBe(1_310_000);
    expect(NOE_2026.powerCharge_krPerKW).toEqual({ aLav: 28.84, bHoej: 51.28 });
    expect(DEFAULTS.gridConnection_krPerMVA).toBeNull();
    expect(DEFAULTS.gridPowerCharge_krPerKW).toBeNull();
    expect(DEFAULTS.connectorTower_mkr).toBeCloseTo(7.2, 9); // group estimate: 6 × Zinus's 1.2 M kr quote
    expect(DEFAULTS.powerCabinet_mkr).toBeNull();
  });
});
