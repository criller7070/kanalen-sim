/**
 * What the verdict plate and the warning callouts say, worked out from the day's numbers. The texts are the
 * spec's (§6.1, §6.2) so the UI only has to print them.
 */
import type { Params } from './defaults';
import { charging } from './charging';
import type { DayResult } from './day';
import type { Crossing } from './sailing';
import { formatClock, scheduleRows } from './schedule';
import type { Weight } from './weight';

export interface Verdict {
  state: 'battery' | 'diesel' | 'infeasible';
  headline: string;
  detail: string;
  crossings: number;
  dieselLitres: number;
  /** Minutes after midnight when the generators first have to run; null when they never do. */
  firstDiesel_min: number | null;
  /** The limits the battery breaks, weight first. */
  broken: ('weight' | 'draught')[];
}

export interface Warning {
  id: 'battery-low' | 'weight' | 'draught' | 'rush-charging' | 'late' | 'speed-cap';
  level: 'amber' | 'red';
  text: string;
}

/** Charging windows shorter than this are worth a warning when diesel is used. */
const SHORT_WINDOW_MIN = 10;

const weightText = (p: Params) => `${p.maxAddedWeight_t} t extra-weight limit`;
const draughtText = (p: Params) => `${p.maxDraught_m.toFixed(2)} m maximum draught`;

function firstDieselMin(day: DayResult): number | null {
  const s = day.segments.find((x) => x.diesel_kW > 1e-9);
  return s ? s.t0 : null;
}

function brokenLimits(w: Weight): Verdict['broken'] {
  const broken: Verdict['broken'] = [];
  if (!w.withinWeight) broken.push('weight');
  if (!w.withinDraught) broken.push('draught');
  return broken;
}

export function verdict(p: Params, day: DayResult, w: Weight): Verdict {
  const t = day.totals;
  const broken = brokenLimits(w);
  const firstDiesel_min = firstDieselMin(day);
  const base = { crossings: t.crossings, dieselLitres: t.dieselLitres, firstDiesel_min, broken };

  if (broken.length) {
    const detail = broken.includes('weight')
      ? `The battery adds ${w.added_t.toFixed(1)} t; the ferry may carry ${p.maxAddedWeight_t} t extra.`
      : `The ferry would float at ${w.newDraught_m.toFixed(2)} m; the maximum is ${p.maxDraught_m.toFixed(2)} m.`;
    return { ...base, state: 'infeasible', headline: `Not feasible: over the ${broken.includes('weight') ? weightText(p) : draughtText(p)}`, detail };
  }

  if (t.electricShare === 1) {
    const pct = day.capacity_kWh > 0 ? Math.round((t.minArrivalThyboron_kWh / day.capacity_kWh) * 100) : 0;
    return {
      ...base,
      state: 'battery',
      headline: 'Runs 100 % on battery',
      detail: `All ${t.crossings} crossings on battery. Lowest charge on return to Thyborøn: ${Math.round(t.minArrivalThyboron_kWh)} kWh (${pct} %).`
    };
  }

  // Never "100 %" while diesel is used, and the same rounding as the percentages shown elsewhere.
  const share = Math.min(99, Math.round(t.electricShare * 100));
  const from = firstDiesel_min === null ? '' : ` from ${formatClock(firstDiesel_min)}`;
  return {
    ...base,
    state: 'diesel',
    headline: `Runs ${share} % on battery`,
    detail: `Diesel generators run${from}: about ${Math.round(t.dieselLitres).toLocaleString('en-GB')} l over ${t.crossings} crossings.`
  };
}

export function warnings(p: Params, day: DayResult, w: Weight, c: Crossing): Warning[] {
  const out: Warning[] = [];
  const diesel = day.totals.diesel_kWh > 1e-9;

  if (diesel) {
    const from = firstDieselMin(day);
    out.push({
      id: 'battery-low',
      level: 'amber',
      text: `Battery too low for the next crossing: diesel from ${from === null ? 'the first crossing' : formatClock(from)}`
    });
  }
  if (!w.withinWeight) out.push({ id: 'weight', level: 'red', text: `Over the ${weightText(p)}` });
  if (!w.withinDraught) out.push({ id: 'draught', level: 'red', text: `Over the ${draughtText(p)}` });

  if (diesel && charging(p).dayPower_kW > 0) {
    const windows = scheduleRows(p, day)
      .filter((r) => !r.overnight)
      .map((r) => r.available_min);
    const shortest = windows.length ? Math.min(...windows) : Infinity;
    if (shortest < SHORT_WINDOW_MIN) out.push({ id: 'rush-charging', level: 'amber', text: `Less than ${Math.floor(shortest) + 1} min to charge at Thyborøn in rush hours` });
  }

  const late = day.totals.lateDepartures;
  if (late > 0) {
    const kn = Number(p.cruiseSpeed_kn.toFixed(2));
    out.push({ id: 'late', level: 'amber', text: `At ${kn} kn the ferry can't keep the timetable: ${late} late ${late === 1 ? 'departure' : 'departures'}` });
  }
  if (c.capped) out.push({ id: 'speed-cap', level: 'amber', text: `Speed needs more than the ${p.maxPropulsion_kW} kW the motors can give` });
  return out;
}
