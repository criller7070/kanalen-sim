import { describe, expect, it } from 'vitest';
import { DAY_TYPES, DEFAULTS } from './defaults';
import { daysPerYear, departures, formatTime, parseTime } from './timetable';

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

describe('timetable', () => {
  it('parses HH:MM into minutes after midnight and rejects malformed times', () => {
    expect(parseTime('06:40')).toBe(400);
    expect(parseTime('21:00')).toBe(1260);
    expect(Number.isNaN(parseTime('25:00'))).toBe(true);
    expect(Number.isNaN(parseTime('12:60'))).toBe(true);
    expect(Number.isNaN(parseTime('noon'))).toBe(true);
  });

  it('formats minutes as HH:MM, rounding to the minute and wrapping past midnight', () => {
    expect(formatTime(400)).toBe('06:40');
    expect(formatTime(395.5)).toBe('06:36');
    expect(formatTime(24 * 60 + 5)).toBe('00:05');
  });

  it('Winter Mon–Fri sails 15 round trips with 40-minute peaks in the morning', () => {
    const d = departures('winter-weekday');
    expect(d).toHaveLength(15);
    expect(d.slice(0, 5)).toEqual([360, 400, 440, 480, 540]);
    expect(d.at(-1)).toBe(18 * 60);
  });

  it('non-stop sails every 40 min from 06:00 to 20:40 = 23 departures', () => {
    const d = departures('non-stop');
    expect(d).toHaveLength(23);
    expect(d[0]).toBe(6 * 60);
    expect(d[1] - d[0]).toBe(40);
    expect(d.at(-1)).toBe(20 * 60 + 40);
  });

  it('takes the 20 non-stop days out of the 66 summer weekdays and sums to 365', () => {
    const days = daysPerYear(DEFAULTS);
    expect(days['non-stop']).toBe(20);
    expect(days['summer-weekday']).toBe(46);
    expect(days['winter-weekday']).toBe(186);
    expect(sum(DAY_TYPES.map((id) => days[id]))).toBe(365);
  });

  it('never takes more non-stop days than there are summer weekdays, nor fewer than none', () => {
    const many = daysPerYear({ nonStopDays: 100 });
    expect(many['non-stop']).toBe(66);
    expect(many['summer-weekday']).toBe(0);
    const negative = daysPerYear({ nonStopDays: -5 });
    expect(negative['non-stop']).toBe(0);
    expect(negative['summer-weekday']).toBe(66);
    expect(sum(DAY_TYPES.map((id) => many[id]))).toBe(365);
  });
});
