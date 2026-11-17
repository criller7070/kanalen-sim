/** The departure schedule plus a summary of the scenario as a CSV file (spec §3 and §6.3). */
import type { DayResult } from '../model/day';
import { UI_DAY_TYPES, WEATHER, type Params } from '../model/defaults';
import type { Economy } from '../model/economy';
import { formatClock, type ScheduleRow } from '../model/schedule';
import type { Verdict } from '../model/verdict';
import { roundLitres } from './format';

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

/** The scenario and its result, written above the schedule so the file says which scenario it describes. */
export interface CsvSummary {
  modules: number;
  battery_kWh: number;
  charger_kW: number;
  speed_kn: number;
  day: string;
  weather: string;
  verdict: string;
  dieselPerDay_L: number;
  /** Rounded to 1,000 l like everywhere else in the UI. */
  dieselSavedPerYear_L: number;
}

export function csvSummary(p: Params, verdict: Verdict, day: DayResult, e: Economy): CsvSummary {
  return {
    modules: p.batteryModules,
    battery_kWh: p.batteryCapacity_kWh,
    charger_kW: p.charger_kW,
    speed_kn: p.cruiseSpeed_kn,
    day: UI_DAY_TYPES.find((d) => d.id === p.dayType)?.label ?? p.dayType,
    weather: WEATHER[p.weather].label,
    verdict: verdict.headline,
    dieselPerDay_L: Math.round(day.totals.dieselLitres),
    dieselSavedPerYear_L: roundLitres(e.dieselAvoided_L)
  };
}

/** A field that may hold a comma, a quote or a line break is quoted. */
const quote = (x: string | number) => (/[",\n]/.test(String(x)) ? `"${String(x).replace(/"/g, '""')}"` : String(x));

/**
 * `sep=,` first, so Excel set to Danish still splits the columns at commas; then the summary as "name,value" lines,
 * a blank line, the header, and one line per round trip. Clock times via `formatClock`, so a late day reads "00:12 +1d".
 */
export function scheduleCsv(rows: readonly ScheduleRow[], summary: CsvSummary): string {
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
  const top = [
    ['Battery modules', summary.modules],
    ['Battery kWh', fixed(summary.battery_kWh, 1)],
    ['Charger kW', summary.charger_kW],
    ['Speed kn', fixed(summary.speed_kn, 1)],
    ['Type of day', summary.day],
    ['Weather', summary.weather],
    ['Verdict', summary.verdict],
    ['Diesel per day l', summary.dieselPerDay_L],
    ['Diesel saved a year l', summary.dieselSavedPerYear_L]
  ].map(([k, v]) => `${quote(k)},${quote(v)}`);
  return ['sep=,', ...top, '', HEADER.join(','), ...lines].join('\n') + '\n';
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
