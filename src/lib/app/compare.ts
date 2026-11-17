/**
 * Compare (spec §6.5): the key numbers of a scenario, and the difference line between A and B.
 * A and B always sail the same day in the same weather (`controls.ts` › `shareDay`), so the difference is the ferry's.
 */
import type { DayResult } from '../model/day';
import { DEFAULTS, UI_DAY_TYPES, type Params } from '../model/defaults';
import { dieselPerYear_L, economy } from '../model/economy';
import type { Weight } from '../model/weight';
import type { YearTotals } from '../model/year';
import { num, roundLitres, signed } from './format';

export type Summary = {
  /** Share of the day's energy on battery, 0–1. */
  share: number;
  dieselPerDay_L: number;
  /** On the economy's measured basis (today = the measured 168,000 l), not the simulated year. */
  dieselPerYear_L: number;
  added_t: number;
  draught_m: number;
  lowest_pct: number;
  /** Into the battery at Thyborøn during the day (the night charge left out). */
  chargedPerDay_kWh: number;
  lateDepartures: number;
  modules: number;
  charger_kW: number;
  speed_kn: number;
  /** The day sailed, in lower case, for the labels ("winter weekday"). */
  day: string;
};

export function summarize(p: Params, day: DayResult, w: Weight, year: YearTotals): Summary {
  const t = day.totals;
  return {
    share: t.electricShare,
    dieselPerDay_L: t.dieselLitres,
    dieselPerYear_L: dieselPerYear_L(p, economy(p, year.electricShare)),
    added_t: w.added_t,
    draught_m: w.newDraught_m,
    lowest_pct: day.capacity_kWh > 0 ? (t.minSoc_kWh / day.capacity_kWh) * 100 : 0,
    chargedPerDay_kWh: t.charged_kWh,
    lateDepartures: t.lateDepartures,
    modules: p.batteryModules,
    charger_kW: p.charger_kW,
    speed_kn: p.cruiseSpeed_kn,
    day: (UI_DAY_TYPES.find((d) => d.id === p.dayType)?.label ?? p.dayType).toLowerCase()
  };
}

/** The on-battery share as the verdict shows it: 100 only without any diesel, otherwise rounded and at most 99. */
function sharePct(share: number, dieselLitres: number): number {
  return dieselLitres > 0 ? Math.min(99, Math.round(share * 100)) : 100;
}

export type Difference = { label: string; a: string; b: string; delta: string; note?: string };

/**
 * The difference line, B against A. Each figure is rounded as shown, and the change is worked out from the
 * rounded figures, so "6 % → 100 %" always reads "+94 pp". Equal figures read "no change". Diesel per day is the
 * simulated day; diesel per year is on the economy's measured basis, rounded to 1,000 l like the verdict's.
 */
export function differences(a: Summary, b: Summary): Difference[] {
  const row = (label: string, x: number, y: number, show: (n: number) => string, change: (d: number) => string, round: (n: number) => number): Difference => {
    const [ra, rb] = [round(x), round(y)];
    const [sa, sb] = [show(ra), show(rb)];
    return { label, a: sa, b: sb, delta: sa === sb ? 'no change' : change(rb - ra) };
  };
  const whole = (n: number) => Math.round(n);
  const tenth = (n: number) => Math.round(n * 10) / 10;
  const mm = (n: number) => Math.round(n * 1000) / 1000;
  const litres = (n: number) => `${num(n)} l`;
  /** The yearly diesel scales the 168,000 l measured at today's speed, so at any other speed it no longer matches the per-day row. */
  const measuredAt = DEFAULTS.cruiseSpeed_kn;
  const yearlyNote = a.speed_kn !== measuredAt || b.speed_kn !== measuredAt ? `measured at today's ${num(measuredAt, 1)} kn timetable` : undefined;

  return [
    row(`On battery (${b.day})`, sharePct(a.share, a.dieselPerDay_L), sharePct(b.share, b.dieselPerDay_L), (n) => `${num(n)} %`, (d) => signed(d, (n) => `${num(n)} pp`), whole),
    row('Diesel per day', a.dieselPerDay_L, b.dieselPerDay_L, litres, (d) => signed(d, litres), whole),
    { ...row(`Diesel per year (from the measured ${litres(DEFAULTS.baselineDiesel_L)})`, a.dieselPerYear_L, b.dieselPerYear_L, litres, (d) => signed(d, litres), roundLitres), note: yearlyNote },
    row('Added weight', a.added_t, b.added_t, (n) => `${num(n, 1)} t`, (d) => signed(d, (n) => `${num(n, 1)} t`), tenth),
    row('Draught', a.draught_m, b.draught_m, (n) => `${num(n, 3)} m`, (d) => signed(d * 100, (n) => `${num(n, 1)} cm`), mm),
    row('Lowest battery', a.lowest_pct, b.lowest_pct, (n) => `${num(n)} %`, (d) => signed(d, (n) => `${num(n)} pp`), whole),
    row('Charging per day', a.chargedPerDay_kWh, b.chargedPerDay_kWh, (n) => `${num(n)} kWh`, (d) => signed(d, (n) => `${num(n)} kWh`), whole),
    row('Late departures', a.lateDepartures, b.lateDepartures, (n) => num(n), (d) => signed(d, (n) => num(n)), whole)
  ];
}

/** A half's key numbers: battery, charging and speed. Today's cable charges overnight only (CLAUDE.md rule 6). */
export function scenarioLine(p: Params): string {
  const maker = p.moduleType === 'pbes-power65' ? 'PBES' : 'Corvus';
  const charge = p.daytimeCharging ? `${Math.round(p.charger_kW)} kW charger at Thyborøn` : `${Math.round(p.charger_kW)} kW cable, overnight only`;
  return `${p.batteryModules} ${maker} modules · ${num(p.batteryCapacity_kWh)} kWh · ${charge} · ${num(p.cruiseSpeed_kn, Number.isInteger(p.cruiseSpeed_kn) ? 0 : 1)} kn`;
}
