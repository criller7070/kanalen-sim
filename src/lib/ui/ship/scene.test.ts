import { describe, expect, it } from 'vitest';
import { DEFAULTS, withModules } from '../../model/defaults';
import { simulateDay, stateAt } from '../../model/day';
import { scheduleRows } from '../../model/schedule';
import { currentRow, sceneAt, stopMinutes, stopSpan } from './scene';

describe('charging minutes for the charging callout', () => {
  const rows = scheduleRows(DEFAULTS, simulateDay(DEFAULTS));

  it('08:45 is the 27-minute stop; rush-hour stops give 7 minutes', () => {
    const m = stopMinutes(rows, 525);
    expect(m.now).toBeCloseTo(27.36, 1);
    expect(m.rush).toBeCloseTo(7.36, 1);
  });

  it('the stop before the last departure counts too', () => {
    const last = rows.at(-1)!;
    expect(stopMinutes(rows, last.departThyboron - 1).now).toBe(rows.at(-2)!.available_min);
  });

  it('while sailing there is no stop now', () => expect(stopMinutes(rows, 366).now).toBe(0));

  it('before the first departure there is no daytime stop yet', () => {
    expect(stopMinutes(rows, 300).now).toBe(0);
  });

  it('a day without rush hours has no rush figure', () => {
    expect(stopMinutes(rows.map((r) => ({ ...r, rush: false })), 525).rush).toBeNull();
  });
});

describe('the scene at a moment', () => {
  const d = simulateDay(DEFAULTS);

  it('08:45 at Thyborøn is charging with the arm out; mid-crossing runs on battery', () => {
    expect(sceneAt(stateAt(d, 525))).toMatchObject({ arm: 1, flow: 'charge' });
    expect(sceneAt(stateAt(d, 366))).toMatchObject({ flow: 'battery', cars: 'aboard' });
  });

  it('charging at 882 kW gives a strong flow; sailing turns the propellers by power', () => {
    expect(sceneAt(stateAt(d, 525)).flowStrength).toBeCloseTo(0.882, 2);
    const live = stateAt(d, 366);
    expect(sceneAt(live).propeller).toBeGreaterThan(0);
    expect(sceneAt(live).propeller).toBeCloseTo(live.load_kW / 748, 6);
    expect(sceneAt(stateAt(d, 525)).propeller).toBe(0);
  });

  it('at 3 kn the ferry is not at the charger at 08:45: arm parked, no charging flow', () => {
    const live = stateAt(simulateDay({ ...DEFAULTS, cruiseSpeed_kn: 3 }), 525);
    expect(live.shore_kW).toBe(0);
    expect(sceneAt(live)).toMatchObject({ arm: 0 });
    expect(sceneAt(live).flow).not.toBe('charge');
  });

  it('docked at Agger: no charger, nothing flows, arm parked', () => {
    expect(sceneAt(stateAt(d, 375))).toMatchObject({ arm: 0, flow: 'none', propeller: 0, exhaust: false });
  });

  it('cars drive off in the first 40 % of a stop, on in the next 40 %, then wait aboard', () => {
    const stop = stopSpan(d, 525);
    const at = (t: number) => sceneAt(stateAt(d, t), stop).cars;
    expect(at(515)).toBe('off');
    expect(at(525)).toBe('on');
    expect(at(537)).toBe('aboard');
  });

  it('no cars on board before the first departure or overnight', () => {
    expect(sceneAt(stateAt(d, 300)).cars).toBe('ashore');
    expect(sceneAt(stateAt(d, 1300)).cars).toBe('ashore');
  });

  it('flow strength and propellers stay within 0–1', () => {
    for (let t = 330; t < 1440; t += 7) {
      const s = sceneAt(stateAt(d, t));
      expect(s.flowStrength).toBeGreaterThanOrEqual(0);
      expect(s.flowStrength).toBeLessThanOrEqual(1);
      expect(s.propeller).toBeGreaterThanOrEqual(0);
      expect(s.propeller).toBeLessThanOrEqual(1);
    }
  });

  it('diesel: amber flow and exhaust when the generators run', () => {
    const p = withModules({ ...DEFAULTS, dayType: 'non-stop' }, 80);
    const day = simulateDay(p);
    const seg = day.segments.find((x) => x.kind === 'sail' && x.diesel_kW > 0)!;
    expect(seg).toBeDefined();
    expect(sceneAt(stateAt(day, (seg.t0 + seg.t1) / 2))).toMatchObject({ flow: 'diesel', exhaust: true });
  });
});

describe('the stop the ferry lies at', () => {
  const d = simulateDay(DEFAULTS);

  it('a Thyborøn stop runs from arrival to departure, plug minutes included', () => {
    const s = stopSpan(d, 525)!;
    expect(s.from).toBeCloseTo(511.64, 1);
    expect(s.to).toBeCloseTo(540, 6);
  });

  it('an Agger stop', () => {
    const s = stopSpan(d, 375)!;
    expect(s.from).toBeCloseTo(371.64, 1);
    expect(s.to).toBeCloseTo(380, 6);
  });

  it('no stop while sailing, before the day or at night', () => {
    expect(stopSpan(d, 366)).toBeNull();
    expect(stopSpan(d, 300)).toBeNull();
    expect(stopSpan(d, 1115)).toBeNull();
  });
});

describe('the current row of the departure schedule', () => {
  const rows = scheduleRows(DEFAULTS, simulateDay(DEFAULTS));

  it('08:45 belongs to the 08:00 round trip (back at 08:32, charging until 09:00)', () => expect(currentRow(rows, 525)).toBe(3));
  it('before the first departure no row is current', () => expect(currentRow(rows, 300)).toBe(-1));
  it('after the last departure the last row stays current through the night', () => expect(currentRow(rows, 1300)).toBe(14));
});
