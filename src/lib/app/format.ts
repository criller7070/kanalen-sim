/** Number formatting used across the UI (English, thin thousands separators). */
import { formatClock, type ScheduleRow } from '../model/schedule';
import { formatTime, MIN_PER_DAY } from '../model/timetable';
import type { LiveState } from '../model/day';
import type { Economy, Investment } from '../model/economy';
import type { Params } from '../model/defaults';
import type { Emergency, LegalCheck } from '../model/emergency';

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

const dayIndex = (min: number) => Math.floor(Math.round(min) / MIN_PER_DAY);

/**
 * The four clock times of a round trip as plain "HH:MM", each with how many midnights it lies after the round
 * trip's own departure: the table prints a small "+1" only where a round trip crosses midnight.
 */
export function scheduleTimes(r: ScheduleRow): { text: string; plus: number }[] {
  const base = dayIndex(r.departThyboron);
  return [r.departThyboron, r.arriveAgger, r.departAgger, r.arriveThyboron].map((m) => ({ text: formatTime(m), plus: dayIndex(m) - base }));
}

/** Per row: the day number (1 = the day after the service day) when the row is the first to depart on a new day, else null. */
export function dayStarts(rows: readonly ScheduleRow[]): (number | null)[] {
  return rows.map((r, i) => {
    const d = dayIndex(r.departThyboron);
    return d > (i === 0 ? 0 : dayIndex(rows[i - 1].departThyboron)) ? d : null;
  });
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

/** One labelled figure on the Economy sheet. `known` is false when the value reads "Unknown – …". */
export interface Figure {
  label: string;
  value: string;
  known: boolean;
}

const figure = (label: string, x: number | null, f: (n: number) => string, reason: string): Figure => ({
  label,
  value: fmtMaybe(x, f, reason),
  known: x !== null && Number.isFinite(x)
});

/** What a business-case figure is waiting for: "needs battery and diesel price", or just one of them. */
function needs(e: Economy): string {
  const names = e.unknown.map((u) => (u === 'battery price' ? 'battery' : 'diesel'));
  return `needs ${names.length ? names.join(' and ') : 'battery and diesel'} price`;
}

/**
 * The business case (spec §9): each figure, or "Unknown – needs battery and diesel price" while a price is missing.
 * A scenario that saves nothing has an infinite payback, which reads "Does not pay back", never a number.
 */
export function businessCase(e: Economy): Figure[] {
  const why = needs(e);
  const payback: Figure =
    e.payback_years === Infinity ? { label: 'Payback', value: 'Does not pay back', known: true } : figure('Payback', e.payback_years, (y) => `${num(y, 1)} years`, why);
  return [
    figure('Total investment', e.investment.total_kr, kr, why),
    figure('Net investment, after grant', e.investment.net_kr, kr, why),
    figure('Net yearly saving', e.netYearlySaving_kr, kr, why),
    payback,
    figure('Loan payment a year', e.loanPayment_kr, kr, why),
    figure('Net yearly cost while the loan runs', e.netYearlyCost_kr, kr, why),
    figure('Cost per car crossing', e.perCar_kr, kr, why)
  ];
}

/** Yearly diesel is an estimate, so it is shown to the nearest 1,000 l, everywhere (verdict, Compare, Economy). */
export function roundLitres(n: number): number {
  return Math.round(n / 1000) * 1000;
}

/** What the sheet can say without either price: litres, CO₂, grid energy, electricity, and the charging side's investment. */
export function knownFigures(e: Economy): Figure[] {
  const known = (label: string, value: string): Figure => ({ label, value, known: true });
  return [
    known('Diesel saved a year', `${num(roundLitres(e.dieselAvoided_L))} l`),
    known('CO₂ saved a year', `${num(e.co2Saved_t)} t`),
    known('Electricity from the grid', `${num(e.grid_MWh)} MWh a year`),
    known('Electricity cost', `${kr(e.electricity_kr)} a year`),
    known('Investment excluding the battery, before contingency and grant', kr(e.investment.excludingBattery_kr))
  ];
}

/** The investment lines (v2 assumptions) with the battery first, which stays unknown without its price. */
export function investmentItems(inv: Investment): Figure[] {
  const item = (label: string, x: number): Figure => ({ label, value: kr(x), known: true });
  return [
    figure('Battery', inv.battery_kr, kr, 'battery price'),
    item('Ship integration', inv.shipIntegration_kr),
    item('DC/DC converter', inv.dcdc_kr),
    item('Onboard receiver', inv.receiver_kr),
    item('Connector tower and shore charger', inv.shoreCharger_kr),
    item('Grid connection', inv.gridConnection_kr),
    item('Transformer', inv.transformer_kr),
    item('Cable to the tower', inv.cable_kr)
  ];
}

/** The two prices the group does not have yet, each "Unknown – not yet obtained" until `defaults.ts` holds a number. */
export function priceRows(p: Params): Figure[] {
  const euro = (v: number) => `€${num(v, v % 1 ? 2 : 0)} per kWh`;
  const perLitre = (v: number) => `${num(v, v % 1 ? 2 : 0)} kr per litre`;
  return [figure('Battery price', p.batteryPrice_eurPerKWh, euro, 'not yet obtained'), figure('Diesel price the operator pays', p.dieselPrice_krPerL, perLitre, 'not yet obtained')];
}

/** The Emergency sheet's endurance line: hours on the fuel tank, or "Not verified" while the tank is unknown. */
export function enduranceLine(em: Emergency): string {
  return em.verified && em.endurance_h !== null ? `${num(em.endurance_h, 1)} h of diesel-only sailing` : 'Not verified – fuel tank capacity unknown';
}

const crossings = (n: number) => `${n} crossing${n === 1 ? '' : 's'}`;

/** "4 crossings at the day's lowest point · 6 crossings after the last departure": the battery's reserve for an unscheduled trip. */
export function reserveLine(em: Emergency): string {
  const low = em.unscheduledAtLowest === 0 ? 'No crossing' : crossings(em.unscheduledAtLowest);
  const after = em.unscheduledAfterLast === 0 ? 'none' : crossings(em.unscheduledAfterLast);
  return `${low} at the day's lowest point · ${after} after the last departure`;
}

/** The legal checklist's badge. Never "compliant" or "approved": only that nothing changes, or that we have not verified it. */
export function legalBadge(status: LegalCheck['status']): string {
  return status === 'unchanged' ? 'Unchanged' : 'Not verified';
}
