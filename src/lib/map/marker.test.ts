import { describe, expect, it } from 'vitest';
import { simulateDay, stateAt } from '../model/day';
import { DEFAULTS } from '../model/defaults';
import { crossing } from '../model/sailing';
import { crossingSoFar_kWh, ferryLabel } from './marker';

const day = simulateDay(DEFAULTS);
const first = day.trips[0];

describe("the ferry marker's label", () => {
  it('nothing used before a crossing, all of it at the far berth', () => {
    expect(crossingSoFar_kWh(day, first.departThyboron - 1)).toBe(0);
    expect(crossingSoFar_kWh(day, first.departThyboron)).toBeCloseTo(0, 6);
    expect(crossingSoFar_kWh(day, first.arriveAgger - 1e-6)).toBeCloseTo(day.crossing.energy_kWh, 1);
  });

  it('grows through the crossing and starts again on the way back', () => {
    const mid = (first.departThyboron + first.arriveAgger) / 2;
    const used = crossingSoFar_kWh(day, mid);
    expect(used).toBeGreaterThan(0);
    expect(used).toBeLessThan(day.crossing.energy_kWh);
    expect(crossingSoFar_kWh(day, first.departAgger + 0.5)).toBeLessThan(used);
    expect(crossingSoFar_kWh(day, (first.arriveAgger + first.departAgger) / 2)).toBe(0);
  });

  it('sailing: speed, battery and kWh this crossing', () => {
    const t = first.departThyboron + 5;
    const live = stateAt(day, t);
    expect(ferryLabel(live, crossing(DEFAULTS), crossingSoFar_kWh(day, t), DEFAULTS.plugTime_min)).toMatch(/^10\.5 kn · \d+ % · \d+ kWh this crossing$/);
  });

  it('docked: where, what and the battery', () => {
    const live = stateAt(day, 525);
    expect(ferryLabel(live, crossing(DEFAULTS), 0, DEFAULTS.plugTime_min)).toBe('Thyborøn · charging · 84 %');
  });
});
