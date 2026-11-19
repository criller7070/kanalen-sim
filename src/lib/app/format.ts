/** Number formatting used across the UI (English, thin thousands separators). */
import { formatClock, type ScheduleRow } from '../model/schedule';
import { formatTime, MIN_PER_DAY } from '../model/timetable';
import type { LiveState } from '../model/day';
import type { Economy } from '../model/economy';
import type { Assumption } from '../model/assumptions';
import { BASELINE_LOG, type Params } from '../model/defaults';
import type { Emergency, LegalCheck } from '../model/emergency';
import { SITE_ASSUMPTIONS } from './site';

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
  /** For an estimate: what it is worked out from, in one short line. */
  basis?: string;
}

const figure = (label: string, x: number | null, f: (n: number) => string, reason: string): Figure => ({
  label,
  value: fmtMaybe(x, f, reason),
  known: x !== null && Number.isFinite(x)
});

/** What a business-case figure is waiting for: the one or two missing inputs by name, otherwise all the prices. */
function needs(e: Economy): string {
  if (e.unknown.length === 0 || e.unknown.length > 2) return 'no sourced prices yet';
  return `needs the ${e.unknown.join(' and ')}`;
}

/**
 * The business case (spec §9): each figure, or "Unknown – …" while an input has no source.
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

const roundTo = (x: number, step: number) => Math.round(x / step) * step;

/** The year's share on battery as a whole percent that never reads 100 while diesel is still used (as the verdict). */
const onBatteryPct = (share: number) => (share >= 1 ? 100 : Math.min(99, Math.round(share * 100)));

/**
 * What the sheet can say without any price. None of it is measured over a year: today's yearly diesel and energy are a
 * logged month scaled up (`BASELINE_LOG`). So each figure is rounded to what it can carry and says what it is worked out
 * from.
 */
export function estimates(e: Economy, p: Params): Figure[] {
  const share = `${onBatteryPct(e.electricShare)} %`;
  const estimate = (label: string, value: string, basis: string): Figure => ({ label, value, known: true, basis });
  return [
    estimate(
      'Diesel saved a year',
      `${num(roundLitres(e.dieselAvoided_L))} l`,
      `Today's ${num(p.baselineDiesel_L)} l a year (${BASELINE_LOG.days} days of ${BASELINE_LOG.period}, scaled up) × ${share} of the year on battery`
    ),
    estimate(
      'CO₂ saved a year',
      `${num(roundTo(e.co2Saved_t, 10))} t`,
      `${num(p.co2Diesel_kgPerL, 2)} kg per litre of diesel, less ${num(p.co2Grid_kgPerKWh * 1000, 1)} g per kWh from the grid (Energistyrelsen)`
    ),
    estimate(
      'Electricity from the grid',
      `${num(roundTo(e.grid_MWh, 10))} MWh a year`,
      `Today's ${num(p.baselineEnergy_MWh)} MWh a year × ${share} ÷ ${num(p.chargeEfficiency * 100)} % charging efficiency (assumed)`
    )
  ];
}

/** Who can supply a value, from the assumptions list, so it is written in one place. */
const askFor = (list: readonly Assumption[], key: keyof Params) => list.find((a) => a.key === key)?.confirmWith ?? 'the group';

const decimals = (v: number) => (Number.isInteger(v) ? 0 : 2);
const mkr = (v: number) => `${num(v, 1)} mio. kr`;

/** One price the business case needs: its label, the Params behind it (the first names who to ask), and how to print it. */
const PRICE_INPUTS: { label: string; keys: (keyof Params)[]; show: (v: number[]) => string }[] = [
  { label: 'Battery price', keys: ['batteryPrice_eurPerKWh'], show: ([v]) => `€${num(v, decimals(v))} per kWh` },
  { label: 'Connector tower (ZPP800)', keys: ['connectorTower_mkr'], show: ([v]) => mkr(v) },
  { label: 'Power cabinet behind it', keys: ['powerCabinet_mkr'], show: ([v]) => mkr(v) },
  { label: 'Onboard receiver', keys: ['receiver_mkr'], show: ([v]) => mkr(v) },
  { label: 'DC/DC converter', keys: ['dcdc_eurPerKW', 'dcdc_kW'], show: ([v, kW]) => `€${num(v, decimals(v))} per kW × ${num(kW)} kW` },
  { label: 'Ship integration, yard and class', keys: ['shipIntegration_mkr'], show: ([v]) => mkr(v) },
  { label: 'Grid connection', keys: ['gridConnection_krPerMVA', 'gridConnection_MVA'], show: ([v, mva]) => `${num(v)} kr per MVA × ${num(mva, decimals(mva))} MVA` },
  { label: 'Transformer and cable, if needed', keys: ['transformer_mkr', 'cableLength_m', 'cable_krPerM'], show: ([t, m, perM]) => `${mkr(t)} + ${num(m)} m at ${num(perM)} kr per m` },
  { label: 'Contingency', keys: ['contingency_pct'], show: ([v]) => `${num(v, decimals(v))} %` },
  { label: 'Grant', keys: ['grant_pct'], show: ([v]) => `${num(v, decimals(v))} %` },
  { label: 'Diesel price the operator pays', keys: ['dieselPrice_krPerL'], show: ([v]) => `${num(v, decimals(v))} kr per litre` },
  { label: 'Electricity price, all-in', keys: ['elPrice_krPerKWh'], show: ([v]) => `${num(v, 2)} kr per kWh` },
  { label: 'Grid charges a year', keys: ['gridPowerCharge_krPerKW', 'gridSubscription_kr'], show: ([v, sub]) => `${num(v, 2)} kr per kW + ${num(sub)} kr` },
  { label: 'Operation and maintenance', keys: ['om_pct'], show: ([v]) => `${num(v, decimals(v))} % a year` },
  { label: 'Generator maintenance saved', keys: ['gensetMaint_krPerKWh'], show: ([v]) => `${num(v, 2)} kr per kWh` },
  { label: 'Battery life', keys: ['batteryLife_years'], show: ([v]) => `${num(v)} years` },
  { label: 'Loan terms', keys: ['interest_pct', 'loanYears'], show: ([r, y]) => `${num(r, decimals(r))} % over ${num(y)} years` }
];

/**
 * Every price the business case needs: its value and where it comes from once the numbers in use hold one, otherwise
 * "Unknown – ask …" with who can supply it. Both are read from the assumptions list (the site's by default, so a
 * number from the group's sheet shows the sheet's source), so they are written once.
 */
export function priceInputs(p: Params, list: readonly Assumption[] = SITE_ASSUMPTIONS): Figure[] {
  return PRICE_INPUTS.map(({ label, keys, show }) => {
    const values = keys.map((k) => p[k] as number | null);
    return values.every((v) => v !== null)
      ? { label, value: show(values as number[]), known: true, basis: list.find((a) => a.key === keys[0])?.source }
      : { label, value: `Unknown – ask ${askFor(list, keys[0])}`, known: false };
  });
}

/** The battery window's two marks, highest first, for the day chart and Detail B: they follow the window in use. */
export function windowMarks(p: Pick<Params, 'socMin_pct' | 'socMax_pct'>): { pct: number; label: string; kind: 'max' | 'min' }[] {
  const pct = (v: number) => `${num(v, Number.isInteger(v) ? 0 : 1)} %`;
  return [
    { pct: p.socMax_pct, label: `max ${pct(p.socMax_pct)}`, kind: 'max' },
    { pct: p.socMin_pct, label: `min ${pct(p.socMin_pct)}`, kind: 'min' }
  ];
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
