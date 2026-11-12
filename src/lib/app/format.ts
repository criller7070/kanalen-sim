/** Number formatting used across the UI (English, thin thousands separators). */
import { formatClock, type ScheduleRow } from '../model/schedule';
import type { LiveState } from '../model/day';

export function num(x: number, decimals = 0): string {
  if (!Number.isFinite(x)) return x > 0 ? '∞' : '–';
  const s = x.toLocaleString('en-GB', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  return s.replace(/^-(?=.*[1-9])/, '−').replace(/^-/, ''); // typographic minus; no "-0"
}

export const pct = (fraction: number, decimals = 0) => `${num(fraction * 100, decimals)} %`;

/** Kroner, compacted: 950 kr, 12.3k kr, 4.25 mio. kr. */
export function kr(x: number): string {
  if (!Number.isFinite(x)) return '–';
  const a = Math.abs(x);
  if (a >= 1e6) return `${num(x / 1e6, a >= 1e8 ? 0 : 2)} mio. kr`;
  if (a >= 1e4) return `${num(x / 1e3, 0)}k kr`;
  return `${num(x, 0)} kr`;
}

export const signed = (x: number, f: (x: number) => string) => (x > 0 ? `+${f(x)}` : f(x));

/**
 * A figure that may be unknown (a null price) or meaningless (Infinity, NaN): "Unknown – {reason}" instead of
 * "NaN kr", "null" or "∞". Unknown stays unknown (CLAUDE.md rule 2).
 */
export function fmtMaybe(x: number | null, f: (n: number) => string, reason: string): string {
  return x === null || !Number.isFinite(x) ? `Unknown – ${reason}` : f(x);
}

/**
 * The facts line in the title block (spec §6.2): round trips, how many fully on battery, how long one takes
 * (Thyborøn to Thyborøn) and the energy charged per round trip. The night charge on the last row is left out.
 */
export function dayFacts(rows: ScheduleRow[]): string {
  if (!rows.length) return 'No round trips';
  const onBattery = rows.filter((r) => r.onBattery).length;
  const roundTrip = Math.round(rows[0].arriveThyboron - rows[0].departThyboron);
  const added = rows.filter((r) => !r.overnight).map((r) => Math.round(r.added_kWh));
  const lo = Math.min(...added);
  const hi = Math.max(...added);
  const charging = !added.length || hi <= 0 ? 'no charging by day' : `charging ${lo === hi ? num(lo) : `${num(lo)}–${num(hi)}`} kWh per round trip`;
  return `${rows.length} round trips · ${onBattery} fully on battery · round trip ${roundTrip} min · ${charging}`;
}

/** The verdict plate's big line and, for "Not feasible: …", the broken limit as a sentence below it. */
export function verdictLines(headline: string): { headline: string; limit: string } {
  const i = headline.indexOf(': ');
  if (i < 0) return { headline, limit: '' };
  const rest = headline.slice(i + 2);
  return { headline: headline.slice(0, i), limit: rest.charAt(0).toUpperCase() + rest.slice(1) };
}

/**
 * The departure schedule's charging cell (spec §6.3): "+101 kWh · 7 min" when the stop does not fill the
 * battery, "+128 kWh · full after 9 of 27 min" when it does, and on the last row whether the night refills it.
 */
export function chargeCell(r: ScheduleRow): string {
  if (r.overnight) {
    return `Overnight at Thyborøn · ${r.fullAfter_min === null ? 'not full by morning' : 'refills'}`;
  }
  if (r.chargePower_kW <= 0) return 'No charging by day';
  const added = `+${num(r.added_kWh)} kWh`;
  return r.fullAfter_min === null
    ? `${added} · ${num(r.available_min)} min`
    : `${added} · full after ${num(r.fullAfter_min)} of ${num(r.available_min)} min`;
}

const PLACE = { thyboron: 'Thyborøn', agger: 'Agger' } as const;

/**
 * One moment of the day in words: when, where, what the ferry is doing, and the battery.
 * A plug minute right before a Thyborøn departure is the connector coming out; any other is it going in.
 */
export function momentParts(live: LiveState, plugTime_min: number): { time: string; place: string; activity: string; kWh: string; pct: string } {
  const place = live.quay ? PLACE[live.quay] : 'at sea';
  let activity: string;
  switch (live.kind) {
    case 'sail':
      activity = live.dir === 'out' ? 'sailing to Agger' : 'sailing to Thyborøn';
      break;
    case 'plug': {
      const next = live.nextDeparture;
      activity = next && next.quay === 'thyboron' && next.t - live.t <= plugTime_min + 1e-9 ? 'unplugging' : 'plugging in';
      break;
    }
    case 'shore':
      activity = 'charging';
      break;
    case 'night':
      activity = 'charging overnight';
      break;
    case 'rest':
      activity = 'moored';
      break;
    default:
      activity = 'at the quay';
  }
  if (live.diesel_kW > 0) activity += ' on diesel';
  return { time: formatClock(live.t), place, activity, kWh: `${num(live.soc_kWh)} kWh`, pct: `${num(live.soc_pct)} %` };
}

/** The chart's tooltip (spec §4): "08:45 · Thyborøn · charging · 510 kWh · 81 %". */
export function momentLine(live: LiveState, plugTime_min: number): string {
  const m = momentParts(live, plugTime_min);
  return `${m.time} · ${m.place} · ${m.activity} · ${m.kWh} · ${m.pct}`;
}

/** "lowest 56 % at 08:32 and 17:32" over the chart: the lowest return to Thyborøn and when. */
export function lowestLine(rows: readonly ScheduleRow[]): string {
  const low = rows.filter((r) => r.lowest);
  if (!low.length) return '';
  const times = low.map((r) => formatClock(r.arriveThyboron));
  const when = times.length <= 2 ? times.join(' and ') : `${times[0]} and ${times.length - 1} more`;
  return `lowest ${num(low[0].socReturn_pct)} % at ${when}`;
}
