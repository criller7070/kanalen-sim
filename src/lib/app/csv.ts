/** The departure schedule as a CSV file (spec §6.3: the schedule is also the export). */
import { formatClock, type ScheduleRow } from '../model/schedule';

const HEADER = [
  'round_trip',
  'depart_thyboron',
  'arrive_agger',
  'depart_agger',
  'arrive_thyboron',
  'late_min',
  'rush',
  'battery_on_return_kwh',
  'battery_on_return_pct',
  'charging_available_min',
  'charging_power_kw',
  'charged_kwh',
  'charged_pct',
  'full_after_min',
  'lowest',
  'on_battery',
  'overnight'
];

const fixed = (x: number, d: number) => (Number.isFinite(x) ? x.toFixed(d) : '');
const yes = (b: boolean) => (b ? 'yes' : 'no');

/** One header line and one line per round trip; clock times via `formatClock`, so a late day reads "00:12 +1d". */
export function scheduleCsv(rows: readonly ScheduleRow[]): string {
  const lines = rows.map((r) =>
    [
      r.n,
      formatClock(r.departThyboron),
      formatClock(r.arriveAgger),
      formatClock(r.departAgger),
      formatClock(r.arriveThyboron),
      fixed(r.late_min, 1),
      yes(r.rush),
      fixed(r.socReturn_kWh, 1),
      fixed(r.socReturn_pct, 1),
      fixed(r.available_min, 1),
      fixed(r.chargePower_kW, 0),
      fixed(r.added_kWh, 1),
      fixed(r.added_pct, 1),
      r.fullAfter_min === null ? '' : fixed(r.fullAfter_min, 1),
      yes(r.lowest),
      yes(r.onBattery),
      yes(r.overnight)
    ].join(',')
  );
  return [HEADER.join(','), ...lines].join('\n') + '\n';
}

/** Saves `content` as a file in the browser. The byte-order mark makes Excel read "ø" as UTF-8. */
export function download(filename: string, content: string, type = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob(['﻿' + content], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
