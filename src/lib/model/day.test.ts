import { describe, expect, it } from 'vitest';
import { applyScenario, DAY_TYPES, DEFAULTS, type DayTypeId, type Params } from './defaults';
import { simulateDay, stateAt, type DayResult, type Segment } from './day';

/** The spreadsheet's crossing: 55 kWh in 15.5 min. All expected values below are worked out by hand from it. */
const SHEET = { energy_kWh: 55, time_min: 15.5 };

const solution630 = DEFAULTS;
const solution840 = applyScenario(DEFAULTS, 'solution-840');
const today = applyScenario(DEFAULTS, 'today');
const todayInSpreadsheet: Params = { ...today, daytimeCharging: true };

const sim = (p: Params, dayType: DayTypeId) => simulateDay(p, { dayType, ...SHEET });
const closeAll = (actual: number[], expected: number[], digits = 6) => {
  expect(actual).toHaveLength(expected.length);
  actual.forEach((a, i) => expect(a).toBeCloseTo(expected[i], digits));
};
const kWh = (s: Segment, key: 'load_kW' | 'battery_kW' | 'diesel_kW' | 'shore_kW') => (s[key] * (s.t1 - s.t0)) / 60;

describe('day simulation – trip by trip, as in the spreadsheet', () => {
  it('the first round trip of the 630 kWh ferry: 567 → 512 → 507.5 → 452.5 kWh, then 3.5 min of charging adds 51.6 kWh', () => {
    const t = sim(solution630, 'winter-weekday').trips[0];
    expect(t.socDepart_kWh).toBe(567);
    expect(t.socArriveAgger_kWh).toBeCloseTo(512, 6);
    expect(t.socDepartAgger_kWh).toBeCloseTo(507.5, 6);
    expect(t.socArriveThyboron_kWh).toBeCloseTo(452.5, 6);
    expect(t.dockThyboron_min).toBeCloseTo(4.5, 6);
    expect(t.charged_kWh).toBeCloseTo(51.625, 6); // (945 − 60) kW × (4.5 − 1) min
    expect(t.socNext_kWh).toBeCloseTo(504.125, 6);
  });

  it('the round trip keeps the timetable: Thyborøn 06:00 → Agger 06:15½, Agger 06:20 → Thyborøn 06:35½', () => {
    const t = sim(solution630, 'winter-weekday').trips[0];
    expect([t.departThyboron, t.arriveAgger, t.departAgger, t.arriveThyboron]).toEqual([360, 375.5, 380, 395.5]);
    expect(t.dockAgger_min).toBeCloseTo(4.5, 9);
    expect(t.lateThyboron_min).toBe(0);
    expect(t.lateAgger_min).toBe(0);
  });

  it('630 kWh: the morning peak draws the battery down to 263.9 kWh at 08:35, and the next stop refills it', () => {
    const d = sim(solution630, 'winter-weekday');
    closeAll(d.trips.slice(0, 4).map((t) => t.socArriveThyboron_kWh), [452.5, 389.625, 326.75, 263.875]);
    expect(d.trips[3].socNext_kWh).toBe(567);
    expect(d.totals.minArrivalThyboron_kWh).toBeCloseTo(263.875, 6);
    expect(d.totals.minSoc_kWh).toBeCloseTo(263.875, 6);
  });

  it('840 kWh takes the full 1000 kW and only goes down to 462.5 kWh', () => {
    const d = sim(solution840, 'winter-weekday');
    closeAll(d.trips.slice(0, 4).map((t) => t.socArriveThyboron_kWh), [641.5, 581.8333, 522.1667, 462.5], 3);
    expect(d.totals.minArrivalThyboron_kWh).toBeCloseTo(462.5, 6);
  });

  it('the battery never charges above socMax: a 24.5 min stop charges at 885 kW until full, then only feeds the quay load', () => {
    const d = sim(solution630, 'winter-weekday');
    const stop = d.segments.filter((s) => s.trip === 4 && s.quay === 'thyboron' && s.t0 >= d.trips[3].arriveThyboron);
    expect(stop.map((s) => s.kind)).toEqual(['plug', 'shore', 'shore', 'plug']);
    closeAll(stop.map((s) => s.battery_kW), [0, 885, 0, 0]);
    closeAll(stop.map((s) => s.shore_kW), [0, 945, 60, 0]);
    expect(stop[1].t1 - stop[1].t0).toBeCloseTo((303.125 / 885) * 60, 6); // 263.875 → 567 kWh
    expect(stop[2].soc1_kWh).toBe(567);
  });
});

describe('day simulation – energy of the day', () => {
  const dayEnergy: [DayTypeId, number, number][] = [
    // day type, round trips, day energy = 2 · trips · 55 kWh + 60 kW × minutes at the quays
    ['winter-weekday', 15, 1940.5],
    ['winter-sat', 11, 1564.5],
    ['winter-sun', 10, 1365.5],
    ['summer-weekday', 18, 2357.5],
    ['summer-sat', 14, 1981.5],
    ['summer-sun', 13, 1782.5],
    ['dec-24-31', 8, 1087.5],
    ['non-stop', 23, 2732.5]
  ];

  it.each(dayEnergy)('%s: %i round trips need %f kWh', (dayType, trips, energy) => {
    const t = sim(solution630, dayType).totals;
    expect(t.trips).toBe(trips);
    expect(t.crossings).toBe(2 * trips);
    expect(t.sailing_kWh).toBeCloseTo(110 * trips, 6);
    expect(t.energy_kWh).toBeCloseTo(energy, 6);
  });

  it('Winter Mon–Fri spends 290.5 min at the quays (67.5 at Agger, 223 at Thyborøn) = 290.5 kWh at 60 kW', () => {
    const t = sim(solution630, 'winter-weekday').totals;
    expect(t.dock_min).toBeCloseTo(290.5, 6);
    expect(t.dock_kWh).toBeCloseTo(290.5, 6);
  });

  it('non-stop: once the 630 kWh battery is down at its minimum the generators cover 993.75 kWh → 63.6 % electric', () => {
    const t = sim(solution630, 'non-stop').totals;
    expect(t.diesel_kWh).toBeCloseTo(993.75, 6);
    expect(t.electricShare).toBeCloseTo(0.63632, 4);
    expect(t.dieselLitres).toBeCloseTo(993.75 * 0.257, 6);
  });

  it('non-stop with 840 kWh: 755.2 kWh diesel → 72.4 % electric', () => {
    const t = sim(solution840, 'non-stop').totals;
    expect(t.diesel_kWh).toBeCloseTo(755.1667, 3);
    expect(t.electricShare).toBeCloseTo(0.72364, 4);
  });

  it('630 kWh, Winter Mon–Fri: the charger delivers 1812 kWh during the day and 114.5 kWh overnight → 2094 kWh from the grid', () => {
    const t = sim(solution630, 'winter-weekday').totals;
    expect(t.shore_kWh).toBeCloseTo(1812, 6);
    expect(t.endSoc_kWh).toBeCloseTo(452.5, 6);
    expect(t.overnight_kWh).toBeCloseTo(114.5, 6);
    expect(t.grid_kWh).toBeCloseTo((1812 + 114.5) / 0.92, 6);
  });
});

describe('day simulation – today', () => {
  it('as operated, the 124.8 usable kWh are gone 1.6 min into the second trip; diesel covers the other 1815.7 kWh', () => {
    const d = sim(today, 'winter-weekday');
    expect(d.totals.diesel_kWh).toBeCloseTo(1815.7, 6);
    expect(d.totals.electric_kWh).toBeCloseTo(124.8, 6);
    expect(d.totals.shore_kWh).toBe(0);
    expect(d.trips[0].diesel_kWh).toBe(0);
    expect(d.trips[0].socNext_kWh).toBeCloseTo(21.4, 6); // 140.4 − 55 − 4.5 − 55 − 4.5
    expect(d.trips[1].diesel_kWh).toBeCloseTo(113.2, 6); // 49.2 + 4.5 + 55 + 4.5
  });

  it('the crossing where the battery runs out is split: battery first, then the generators', () => {
    const d = sim(today, 'winter-weekday');
    const leg = d.segments.filter((s) => s.kind === 'sail' && s.trip === 2 && s.dir === 'out');
    expect(leg).toHaveLength(2);
    expect(leg.map((s) => [s.span0, s.span1])).toEqual([
      [400, 415.5],
      [400, 415.5]
    ]);
    expect(leg[0].t1).toBeCloseTo(400 + (15.5 * 5.8) / 55, 6); // 5.8 kWh left above the minimum
    expect(leg[0].diesel_kW).toBe(0);
    expect(leg[1].battery_kW).toBe(0);
    expect(kWh(leg[1], 'diesel_kW')).toBeCloseTo(49.2, 6);
  });

  it('at a quay without shore power the generators cover the 60 kW once the battery is at its minimum', () => {
    const d = sim(today, 'winter-weekday');
    const stop = d.segments.find((s) => s.kind === 'dock' && s.quay === 'agger' && s.trip === 5)!;
    expect(stop.diesel_kW).toBe(60);
    expect(stop.battery_kW).toBe(0);
    expect(stop.soc1_kWh).toBeCloseTo(15.6, 6);
  });

  it('the spreadsheet variant (39 kW at every Thyborøn stop) needs 1665.85 kWh of diesel', () => {
    const d = sim(todayInSpreadsheet, 'winter-weekday');
    expect(d.totals.diesel_kWh).toBeCloseTo(1665.85, 6);
    expect(d.totals.electricShare).toBeCloseTo(0.14154, 4);
    // 39 kW cannot cover the 60 kW quay load: the battery (or the generators) add the missing 21 kW.
    const stop = d.segments.find((s) => s.kind === 'shore' && s.trip === 1)!;
    expect(stop.shore_kW).toBe(39);
    expect(stop.battery_kW).toBeCloseTo(-21, 9);
  });
});

describe('day simulation – running late', () => {
  it('at 7 kn every departure is on time', () => {
    const t = simulateDay(DEFAULTS, { dayType: 'winter-weekday' }).totals;
    expect(t.lateDepartures).toBe(0);
    expect(t.maxLate_min).toBe(0);
  });

  it('at 4 kn a crossing takes 25.3 min: the ferry leaves Agger late and falls up to 37 min behind in the morning peak', () => {
    const d = simulateDay({ ...DEFAULTS, cruiseSpeed_kn: 4 }, { dayType: 'winter-weekday' });
    const first = d.trips[0];
    expect(first.arriveAgger).toBeCloseTo(385.3, 1);
    expect(first.departAgger).toBe(first.arriveAgger);
    expect(first.dockAgger_min).toBe(0);
    expect(first.lateAgger_min).toBeCloseTo(5.3, 1);
    expect(d.trips[1].lateThyboron_min).toBeCloseTo(10.6, 1);
    expect(d.totals.maxLate_min).toBeCloseTo(37.1, 1);
    expect(d.totals.lateDepartures).toBeGreaterThan(0);
  });

  it('with no time left at Thyborøn there is no charging at that stop', () => {
    const d = simulateDay({ ...DEFAULTS, cruiseSpeed_kn: 4 }, { dayType: 'winter-weekday' });
    expect(d.trips[0].dockThyboron_min).toBe(0);
    expect(d.trips[0].charged_kWh).toBe(0);
    expect(d.trips[0].socNext_kWh).toBe(d.trips[0].socArriveThyboron_kWh);
  });
});

describe('day simulation – overnight', () => {
  it('630 kWh: the 114.5 kWh used on the last trip are back after 7.3 min at 945 kW', () => {
    const o = sim(solution630, 'winter-weekday').overnight;
    expect(o.power_kW).toBe(945);
    expect(o.needed_kWh).toBeCloseTo(114.5, 6);
    expect(o.needed_min).toBeCloseTo(7.27, 2);
    expect(o.available_min).toBeCloseTo(683.5, 6); // 18:35½ → 06:00, minus the plug time
    expect(o.ok).toBe(true);
  });

  it("today: the 39 kW cable needs 3.2 h to refill 124.8 kWh, which the night allows", () => {
    const o = sim(today, 'winter-weekday').overnight;
    expect(o.power_kW).toBe(39);
    expect(o.needed_kWh).toBeCloseTo(124.8, 6);
    expect(o.needed_min).toBeCloseTo(192, 6);
    expect(o.ok).toBe(true);
  });

  it('without a charger the battery cannot be refilled', () => {
    const o = sim({ ...solution630, charger_kW: 0 }, 'winter-weekday').overnight;
    expect(o.power_kW).toBe(0);
    expect(o.needed_min).toBe(Infinity);
    expect(o.ok).toBe(false);
  });

  it('a charger too small for the night is flagged', () => {
    // Summer Mon–Fri ends 21:35½ and starts 06:00: 503.5 min. 5 kW delivers ≈ 42 kWh; the empty battery needs 504.
    const o = sim({ ...solution630, charger_kW: 5, daytimeCharging: false }, 'summer-weekday').overnight;
    expect(o.ok).toBe(false);
  });
});

describe('timeline – what the animation plays', () => {
  const cases: [string, Params, { energy_kWh?: number; time_min?: number }][] = [
    ['630 kWh', solution630, SHEET],
    ['840 kWh', solution840, SHEET],
    ['today', today, SHEET],
    ['today in the spreadsheet', todayInSpreadsheet, SHEET],
    ['630 kWh at 4 kn (late)', { ...solution630, cruiseSpeed_kn: 4 }, {}],
    ['630 kWh at 10 kn', { ...solution630, cruiseSpeed_kn: 10 }, {}],
    ['a 40 kW charger', { ...solution630, charger_kW: 40 }, {}],
    ['no plug time', { ...solution630, plugTime_min: 0 }, SHEET]
  ];
  const days: [string, DayResult][] = cases.flatMap(([name, p, o]) =>
    DAY_TYPES.map((dayType): [string, DayResult] => [`${name}, ${dayType}`, simulateDay(p, { dayType, ...o })])
  );

  it.each(days)('%s: segments follow each other without gaps and the battery level is continuous', (_, d) => {
    expect(d.segments.length).toBeGreaterThan(0);
    for (let i = 1; i < d.segments.length; i++) {
      expect(d.segments[i].t0).toBeCloseTo(d.segments[i - 1].t1, 9);
      expect(d.segments[i].soc0_kWh).toBeCloseTo(d.segments[i - 1].soc1_kWh, 9);
    }
    for (const s of d.segments) expect(s.t1).toBeGreaterThan(s.t0);
  });

  it.each(days)('%s: in every segment shore + diesel = load + battery, and the battery change matches its power', (_, d) => {
    for (const s of d.segments) {
      expect(s.shore_kW + s.diesel_kW).toBeCloseTo(s.load_kW + s.battery_kW, 9);
      expect(s.soc1_kWh - s.soc0_kWh).toBeCloseTo(kWh(s, 'battery_kW'), 6);
    }
  });

  it.each(days)('%s: the battery stays inside its band and diesel only runs with the battery at its minimum', (_, d) => {
    for (const s of d.segments) {
      for (const soc of [s.soc0_kWh, s.soc1_kWh]) {
        expect(soc).toBeGreaterThanOrEqual(d.limits.min - 1e-9);
        expect(soc).toBeLessThanOrEqual(d.limits.max + 1e-9);
      }
      if (s.diesel_kW > 0) {
        expect(s.soc0_kWh).toBeCloseTo(d.limits.min, 9);
        expect(s.soc1_kWh).toBeCloseTo(d.limits.min, 9);
      }
    }
  });

  it.each(days)('%s: the segments add up to the totals of the day', (_, d) => {
    const service = d.segments.filter((s) => s.kind !== 'night');
    const sum = (key: 'diesel_kW' | 'shore_kW') => service.reduce((acc, s) => acc + kWh(s, key), 0);
    expect(sum('diesel_kW')).toBeCloseTo(d.totals.diesel_kWh, 6);
    expect(sum('shore_kW')).toBeCloseTo(d.totals.shore_kWh, 6);
    expect(d.trips.reduce((acc, t) => acc + t.diesel_kWh, 0)).toBeCloseTo(d.totals.diesel_kWh, 6);
  });

  it('today as operated: all energy of the day is either battery or diesel', () => {
    const d = sim(today, 'winter-weekday');
    const load = d.segments.filter((s) => s.kind !== 'night').reduce((acc, s) => acc + kWh(s, 'load_kW'), 0);
    expect(load).toBeCloseTo(d.totals.energy_kWh, 6);
    expect(d.totals.diesel_kWh + 124.8).toBeCloseTo(d.totals.energy_kWh, 6);
  });

  it('the day starts by unplugging and ends by plugging in for the night charge', () => {
    const d = sim(solution630, 'winter-weekday');
    const first = d.segments[0];
    expect([first.kind, first.plug, first.t0, first.t1]).toEqual(['plug', 'out', 359.5, 360]);
    const tail = d.segments.slice(-2);
    expect(tail.map((s) => s.kind)).toEqual(['plug', 'night']);
    expect(tail[0].plug).toBe('in');
    expect(tail[1].shore_kW).toBe(945);
    expect(tail[1].soc1_kWh).toBe(567);
  });
});

describe('stateAt – one instant of the animated day', () => {
  const d = sim(solution630, 'winter-weekday');

  it('before the first departure the ferry rests at Thyborøn, full and plugged in', () => {
    const s = stateAt(d, 300);
    expect(s.kind).toBe('rest');
    expect(s.quay).toBe('thyboron');
    expect(s.position).toBe(0);
    expect(s.soc_kWh).toBe(567);
    expect(s.soc_pct).toBeCloseTo(90, 9);
    expect(s.plug).toBe(1);
    expect(s.crossings).toBe(0);
    expect(s.nextDeparture).toEqual({ t: 360, quay: 'thyboron' });
  });

  it('half-way through the first crossing it is half-way to Agger, running on the battery', () => {
    const s = stateAt(d, 360 + 7.75);
    expect(s.kind).toBe('sail');
    expect(s.dir).toBe('out');
    expect(s.quay).toBeNull();
    expect(s.legProgress).toBeCloseTo(0.5, 9);
    expect(s.position).toBeCloseTo(0.5, 9);
    expect(s.soc_kWh).toBeCloseTo(539.5, 6);
    expect(s.battery_kW).toBeCloseTo(-212.903, 2); // 55 kWh in 15.5 min
    expect(s.diesel_kW).toBe(0);
    expect(s.plug).toBe(0);
  });

  it('at the Agger quay it has done one crossing and waits for the 06:20 departure', () => {
    const s = stateAt(d, 377);
    expect(s.kind).toBe('dock');
    expect(s.quay).toBe('agger');
    expect(s.position).toBe(1);
    expect(s.crossings).toBe(1);
    expect(s.soc_kWh).toBeCloseTo(510.5, 6); // 512 − 60 kW × 1.5 min
    expect(s.nextDeparture).toEqual({ t: 380, quay: 'agger' });
  });

  it('on the way back the position runs from Agger (1) to Thyborøn (0)', () => {
    const s = stateAt(d, 380 + 3.875);
    expect(s.dir).toBe('back');
    expect(s.legProgress).toBeCloseTo(0.25, 9);
    expect(s.position).toBeCloseTo(0.75, 9);
  });

  it('at Thyborøn the connector plugs in over the first half minute, charges, and unplugs before departure', () => {
    const plugging = stateAt(d, 395.75);
    expect(plugging.kind).toBe('plug');
    expect(plugging.plug).toBeCloseTo(0.5, 9);
    expect(plugging.shore_kW).toBe(0);
    expect(plugging.crossings).toBe(2);

    const charging = stateAt(d, 398);
    expect(charging.kind).toBe('shore');
    expect(charging.plug).toBe(1);
    expect(charging.shore_kW).toBe(945);
    expect(charging.battery_kW).toBe(885);
    expect(charging.soc_kWh).toBeCloseTo(482, 6); // 452.5 + 885 kW × 2 min
    expect(charging.shore_kWh).toBeCloseTo(31.5, 6); // 945 kW × 2 min

    const unplugging = stateAt(d, 399.75);
    expect(unplugging.kind).toBe('plug');
    expect(unplugging.plug).toBeCloseTo(0.5, 9);
  });

  it('after the night charge it rests at Thyborøn, full again, with the whole day counted', () => {
    const s = stateAt(d, 21 * 60 + 40);
    expect(s.kind).toBe('rest');
    expect(s.quay).toBe('thyboron');
    expect(s.soc_kWh).toBe(567);
    expect(s.plug).toBe(1);
    expect(s.crossings).toBe(30);
    expect(s.diesel_kWh).toBe(0);
    expect(s.shore_kWh).toBeCloseTo(1812 + 114.5, 6);
    expect(s.nextDeparture).toBeNull();
  });

  it("today's ferry at noon sails on its generators with the battery flat at its minimum", () => {
    const s = stateAt(sim(today, 'winter-weekday'), 12 * 60 + 5);
    expect(s.kind).toBe('sail');
    expect(s.diesel_kW).toBeCloseTo(212.903, 2);
    expect(s.battery_kW).toBe(0);
    expect(s.soc_kWh).toBeCloseTo(15.6, 6);
    expect(s.soc_pct).toBeCloseTo(10, 6);
  });

  it('the diesel counter only grows while the generators run', () => {
    const t = sim(today, 'winter-weekday');
    expect(stateAt(t, 399).diesel_kWh).toBe(0);
    expect(stateAt(t, 415.5).diesel_kWh).toBeCloseTo(49.2, 6);
    expect(stateAt(t, 30 * 60).diesel_kWh).toBeCloseTo(1815.7, 6);
  });
});
