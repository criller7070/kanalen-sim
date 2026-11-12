/** Timetable helpers: clock times, Thyborøn departures per day type and days per year. */
import { DAY_TYPES, TIMETABLE, type DayTypeId, type Params } from './defaults';

export const MIN_PER_DAY = 24 * 60;

/** "HH:MM" → minutes after midnight (NaN if malformed). */
export function parseTime(hhmm: string): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return NaN;
  const h = Number(m[1]);
  const min = Number(m[2]);
  return h < 24 && min < 60 ? h * 60 + min : NaN;
}

/** Minutes after midnight → "HH:MM" (rounded to the minute, wraps past midnight). */
export function formatTime(minutes: number): string {
  const total = Math.round(minutes);
  const m = ((total % MIN_PER_DAY) + MIN_PER_DAY) % MIN_PER_DAY;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/** Thyborøn departures of a day type, in minutes after midnight. */
export function departures(dayType: DayTypeId): number[] {
  return TIMETABLE[dayType].departures.map(parseTime);
}

/**
 * Days per year of each day type. The non-stop days are busy summer days, so they are taken out of the
 * summer weekdays; the total is always 365.
 */
export function daysPerYear(p: Pick<Params, 'nonStopDays'>): Record<DayTypeId, number> {
  const summerWeekdays = TIMETABLE['summer-weekday'].daysPerYear;
  const nonStop = Math.min(summerWeekdays, Math.max(0, Math.round(p.nonStopDays)));
  const days = Object.fromEntries(DAY_TYPES.map((id) => [id, TIMETABLE[id].daysPerYear])) as Record<DayTypeId, number>;
  days['summer-weekday'] = summerWeekdays - nonStop;
  days['non-stop'] = nonStop;
  return days;
}
