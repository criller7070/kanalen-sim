/**
 * The group's numbers sheet ("Kanalen simulator: numbers to fill in", Google Drive › Prototype): group members who
 * don't edit code enter the numbers the site is missing there. This module checks its rows by the same rules the sheet
 * applies while they type, and lays the good ones over the code's numbers.
 *
 * Only type imports, so the build script (`scripts/fetch-numbers.mjs`) can run this file with Node directly.
 */
import type { Params } from './defaults';

type Rule = 'above0' | 'atLeast0' | 'percent' | 'wholeAbove0';

/** Every number the sheet may set, with the check its row has in the sheet. */
export const SHEET_RULES = {
  batteryPrice_eurPerKWh: 'above0',
  batteryLife_years: 'above0',
  socMin_pct: 'percent',
  socMax_pct: 'percent',
  connectorTower_mkr: 'above0',
  powerCabinet_mkr: 'above0',
  receiver_mkr: 'above0',
  dcdc_kW: 'above0',
  dcdc_eurPerKW: 'above0',
  shipIntegration_mkr: 'above0',
  transformer_mkr: 'atLeast0',
  cableLength_m: 'above0',
  cable_krPerM: 'above0',
  gridPowerCharge_krPerKW: 'above0',
  gridSubscription_kr: 'above0',
  dieselPrice_krPerL: 'above0',
  elPrice_krPerKWh: 'above0',
  om_pct: 'percent',
  gensetMaint_krPerKWh: 'above0',
  contingency_pct: 'percent',
  grant_pct: 'percent',
  interest_pct: 'percent',
  loanYears: 'wholeAbove0',
  fuelTank_L: 'above0'
} as const satisfies Partial<Record<keyof Params, Rule>>;

export type SheetCode = keyof typeof SHEET_RULES;

/** One row as read from the sheet: its code (column K), value (D), source (E) and date (G). Never who entered it. */
export interface SheetRow {
  code: string;
  value: number | null;
  source: string;
  date: string;
}

/** Where a number the sheet set comes from. A source starting "Assumption" keeps it an assumption. */
export interface Supplied {
  source: string;
  date: string;
  assumption: boolean;
}

/** A row that was not used, and why, for the build log. */
export interface Skipped {
  code: string;
  reason: string;
}

export type SuppliedMap = Partial<Record<SheetCode, Supplied>>;

export interface SheetApplied {
  params: Params;
  supplied: SuppliedMap;
  skipped: Skipped[];
}

const isSheetCode = (code: string): code is SheetCode => Object.hasOwn(SHEET_RULES, code);

/** Why a value breaks its rule, or null when it passes. */
function breaks(rule: Rule, v: number): string | null {
  switch (rule) {
    case 'above0':
      return v > 0 ? null : 'must be above 0';
    case 'atLeast0':
      return v >= 0 ? null : 'must be 0 or more';
    case 'percent':
      return v >= 0 && v <= 100 ? null : 'must be from 0 to 100';
    case 'wholeAbove0':
      return v > 0 && Number.isInteger(v) ? null : 'must be a whole number above 0';
  }
}

/**
 * The params with every good row of the sheet laid over them. A row counts once (the first with its code), only with a
 * number that passes its rule and a source; an empty row is ignored. Last, the battery window must keep its lowest
 * charge below its highest; if the sheet breaks that, both go back to `p`'s values.
 */
export function applySheet(p: Params, rows: readonly SheetRow[]): SheetApplied {
  const params: Params = { ...p };
  const supplied: SuppliedMap = {};
  const skipped: Skipped[] = [];
  const seen = new Set<string>();

  for (const { code, value, source, date } of rows) {
    if (!isSheetCode(code)) {
      skipped.push({ code, reason: "not one of the sheet's numbers" });
      continue;
    }
    if (seen.has(code)) {
      skipped.push({ code, reason: 'appears twice' });
      continue;
    }
    seen.add(code);
    if (value === null) continue;
    const reason = !Number.isFinite(value) ? 'not a number' : (breaks(SHEET_RULES[code], value) ?? (source.trim() === '' ? 'no source' : null));
    if (reason) {
      skipped.push({ code, reason });
      continue;
    }
    params[code] = value;
    supplied[code] = { source: source.trim(), date: date.trim(), assumption: /^assumption/i.test(source.trim()) };
  }

  if (params.socMin_pct >= params.socMax_pct) {
    for (const code of ['socMin_pct', 'socMax_pct'] as const) {
      if (!supplied[code]) continue;
      params[code] = p[code];
      delete supplied[code];
      skipped.push({ code, reason: 'lowest charge must be below the highest' });
    }
  }

  return { params, supplied, skipped };
}

interface GvizCell {
  v?: unknown;
  f?: string;
}

const text = (c: GvizCell | null | undefined) => (typeof c?.v === 'string' ? c.v : '');

/** The number as typed: "15%" is stored as 0.15 but shown as "15%", and the group meant 15. */
function typed(c: GvizCell | null | undefined): number | null {
  if (typeof c?.v !== 'number') return null;
  return c.f?.trim().endsWith('%') ? Number((c.v * 100).toPrecision(12)) : c.v;
}

/**
 * The rows of the sheet's Google Visualization response (`gviz/tq?tqx=out:json`, range D6:K). Rows without a code
 * (section headings) are dropped, and column F (who entered it) is never read. If no row carries one of the sheet's
 * codes, the layout has changed: that fails rather than quietly dropping every number from the site.
 */
export function rowsFromGviz(body: string): SheetRow[] {
  const start = body.indexOf('(', body.indexOf('setResponse'));
  const end = body.lastIndexOf(')');
  if (body.indexOf('setResponse') < 0 || start < 0 || end <= start) throw new Error("Numbers sheet: the answer isn't the sheet (is it still shared with anyone with the link?)");
  const response = JSON.parse(body.slice(start + 1, end)) as { status?: string; table?: { rows?: { c: (GvizCell | null)[] }[] } };
  if (response.status !== 'ok') throw new Error(`Numbers sheet: Google answered "${response.status}"`);
  const rows = (response.table?.rows ?? [])
    .map(({ c }) => ({
      code: text(c[7]).trim(),
      value: typed(c[0]),
      source: text(c[1]),
      date: c[3]?.f ?? text(c[3])
    }))
    .filter((r) => r.code !== '');
  if (!rows.some((r) => isSheetCode(r.code))) throw new Error('Numbers sheet: no row has a code the site knows in column K (has the layout changed?)');
  return rows;
}
