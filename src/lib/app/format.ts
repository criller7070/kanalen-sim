/** Number formatting used across the UI (English, thin thousands separators). */
import type { ScheduleRow } from '../model/schedule';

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
