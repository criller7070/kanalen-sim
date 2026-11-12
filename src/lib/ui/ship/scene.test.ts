import { describe, expect, it } from 'vitest';
import { DEFAULTS } from '../../model/defaults';
import { simulateDay, stateAt } from '../../model/day';
import { scheduleRows } from '../../model/schedule';
import { currentRow, PLUGGED_IN, stillScene, stopMinutes } from './scene';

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

describe('the static scene until the clock arrives', () => {
  it('has the arm out and power flowing into the battery', () => {
    expect(PLUGGED_IN).toMatchObject({ arm: 1, flow: 'charge', exhaust: false });
  });
});

describe('the still picture never shows charging the model does not', () => {
  it('08:45 on the default day: plugged in', () => {
    expect(stillScene(stateAt(simulateDay(DEFAULTS), 525))).toEqual(PLUGGED_IN);
  });

  it('at 3 kn the ferry is not at the charger at 08:45: arm parked, no charging flow', () => {
    const live = stateAt(simulateDay({ ...DEFAULTS, cruiseSpeed_kn: 3 }), 525);
    expect(live.shore_kW).toBe(0);
    expect(stillScene(live)).toMatchObject({ arm: 0 });
    expect(stillScene(live).flow).not.toBe('charge');
  });
});

describe('the current row of the departure schedule', () => {
  const rows = scheduleRows(DEFAULTS, simulateDay(DEFAULTS));

  it('08:45 belongs to the 08:00 round trip (back at 08:32, charging until 09:00)', () => expect(currentRow(rows, 525)).toBe(3));
  it('before the first departure no row is current', () => expect(currentRow(rows, 300)).toBe(-1));
  it('after the last departure the last row stays current through the night', () => expect(currentRow(rows, 1300)).toBe(14));
});
