import { describe, expect, it } from 'vitest';
import { DEFAULTS } from '../model/defaults';
import { simulateDay } from '../model/day';
import { Clock, dayKey, dayWindow, parseTime, SPEEDS } from './clock.svelte';

describe('the day window', () => {
  it('runs from half an hour before the first departure to midnight on a normal day', () => {
    expect(dayWindow(simulateDay(DEFAULTS))).toEqual({ from: 330, to: 1440 });
  });

  it('dayWindow covers past midnight at 2 kn', () => {
    const d = simulateDay({ ...DEFAULTS, cruiseSpeed_kn: 2 });
    expect(dayWindow(d).to).toBeGreaterThan(1440);
    expect(dayWindow(d).to).toBeCloseTo(d.trips.at(-1)!.arriveThyboron + 30, 6);
  });

  it('an empty day still has a window', () => {
    const d = simulateDay(DEFAULTS);
    expect(dayWindow({ ...d, trips: [], departures: [] })).toEqual({ from: 0, to: 1440 });
  });
});

describe('the clock', () => {
  it('starts paused at 08:45, at ×300', () => {
    const c = new Clock();
    expect(c.t).toBe(525);
    expect(c.playing).toBe(false);
    expect(c.speed).toBe(300);
    expect(SPEEDS).toEqual([60, 300, 600, 1800]);
  });

  it('clamp brings a time past the end of a shorter day back to its end', () => {
    const slow = dayWindow(simulateDay({ ...DEFAULTS, cruiseSpeed_kn: 2 }));
    const c = new Clock();
    c.seek(1560); // 02:00 +1d, inside the 2 kn day
    c.clamp(slow);
    expect(c.t).toBe(1560);
    c.clamp(dayWindow(simulateDay(DEFAULTS))); // back at 10.5 kn the day ends at 24:00
    expect(c.t).toBe(1440);
  });

  it('clamp also lifts a time before the day, and leaves a time inside it alone', () => {
    const w = dayWindow(simulateDay(DEFAULTS));
    const c = new Clock();
    c.seek(10);
    c.clamp(w);
    expect(c.t).toBe(w.from);
    c.seek(600);
    c.clamp(w);
    expect(c.t).toBe(600);
  });

  it('a ?t= far past the day opens at the end of the window', () => {
    const w = dayWindow(simulateDay(DEFAULTS));
    const c = new Clock();
    c.seek(parseTime('999999')!);
    c.clamp(w);
    expect(c.t).toBe(w.to);
  });

  it('tick at ×300: one real second = 5 minutes, wrapping at the end', () => {
    const c = new Clock();
    c.seek(1000);
    c.tick(1000, { from: 330, to: 1004 });
    expect(c.t).toBe(330 + 1);
  });

  it('tick at ×60: one real second = one minute', () => {
    const c = new Clock();
    c.speed = 60;
    c.tick(1000, { from: 330, to: 1440 });
    expect(c.t).toBe(526);
  });

  it('play, pause and toggle', () => {
    const c = new Clock();
    c.play();
    expect(c.playing).toBe(true);
    c.toggle();
    expect(c.playing).toBe(false);
    c.toggle();
    c.pause();
    expect(c.playing).toBe(false);
  });

  it('jump moves ±15 min and stops at the ends of the window', () => {
    const c = new Clock();
    const w = { from: 330, to: 1440 };
    c.jump(15, w);
    expect(c.t).toBe(540);
    c.seek(335);
    c.jump(-15, w);
    expect(c.t).toBe(330);
    c.seek(1435);
    c.jump(15, w);
    expect(c.t).toBe(1440);
  });
});

describe('a time in the address', () => {
  it('reads HH:MM and plain minutes', () => {
    expect(parseTime('06:06')).toBe(366);
    expect(parseTime('8:45')).toBe(525);
    expect(parseTime('1000')).toBe(1000);
  });

  it('ignores anything else', () => {
    expect(parseTime(null)).toBeNull();
    expect(parseTime('')).toBeNull();
    expect(parseTime('noon')).toBeNull();
    expect(parseTime('25:99')).toBeNull();
    expect(parseTime('-5')).toBeNull();
  });
});

describe('keys on the sheet', () => {
  it('space plays and pauses, ←/→ jump 15 minutes', () => {
    expect(dayKey(' ', 'other')).toBe('toggle');
    expect(dayKey('ArrowLeft', 'other')).toBe(-15);
    expect(dayKey('ArrowRight', 'other')).toBe(15);
    expect(dayKey('a', 'other')).toBeNull();
  });

  it('leaves keys alone in a field or slider, and space on a button (it presses the button)', () => {
    expect(dayKey(' ', 'field')).toBeNull();
    expect(dayKey('ArrowLeft', 'field')).toBeNull();
    expect(dayKey(' ', 'button')).toBeNull();
    expect(dayKey('ArrowRight', 'button')).toBe(15);
  });
});
