/**
 * The one store: scenario B (the six controls), scenario A (Today, or a copy of B), Compare and the open sheet.
 * Everything the sheets show is derived from `a` and `b` through the model, so the picture never disagrees
 * with the numbers. The logic lives in `controls.ts` and `url.ts`; this file only wires it to runes.
 */
import type { Params } from '../model/defaults';
import { simulateDay } from '../model/day';
import { weight } from '../model/weight';
import { verdict, warnings } from '../model/verdict';
import { scheduleRows } from '../model/schedule';
import { crossing } from '../model/sailing';
import { simulateYear } from '../model/year';
import { economy } from '../model/economy';
import { applyToScenarios, shareDay, type ControlId } from './controls';
import { differences, summarize } from './compare';
import { TODAY_PARAMS, urlFromScenarios, type UrlState } from './url';
import { BASE } from './site';

export type SheetId = 'day' | 'route' | 'whatif' | 'economy' | 'emergency' | 'assumptions';

export const SHEETS: { id: SheetId; label: string }[] = [
  { id: 'day', label: 'The day' },
  { id: 'route', label: 'Route' },
  { id: 'whatif', label: 'What if' },
  { id: 'economy', label: 'Economy' },
  { id: 'emergency', label: 'Emergency' },
  { id: 'assumptions', label: 'Assumptions & sources' }
];

export class App {
  // Raw state: the scenarios are replaced whole by the setters, never mutated.
  b = $state.raw<Params>(BASE);
  a = $state.raw<Params>(TODAY_PARAMS);
  compare = $state(false);
  sheet = $state<SheetId>('day');

  /** Today's ferry on B's day and weather, for the verdict's "Today's ferry" line. */
  today = $derived(shareDay(TODAY_PARAMS, this.b));

  crossingB = $derived(crossing(this.b));
  dayB = $derived(simulateDay(this.b));
  dayA = $derived(simulateDay(this.a));
  dayToday = $derived(simulateDay(this.today));
  weightB = $derived(weight(this.b));
  weightA = $derived(weight(this.a));
  verdictB = $derived(verdict(this.b, this.dayB, this.weightB));
  verdictA = $derived(verdict(this.a, this.dayA, this.weightA));
  rowsB = $derived(scheduleRows(this.b, this.dayB));
  warningsB = $derived(warnings(this.b, this.dayB, this.weightB, this.crossingB));
  yearB = $derived(simulateYear(this.b));
  economyB = $derived(economy(this.b, this.yearB.electricShare));

  // Compare (computed only while a sheet reads them).
  rowsA = $derived(scheduleRows(this.a, this.dayA));
  yearA = $derived(simulateYear(this.a));
  summaryA = $derived(summarize(this.a, this.dayA, this.weightA, this.yearA));
  summaryB = $derived(summarize(this.b, this.dayB, this.weightB, this.yearB));
  /** The difference line, B against A. */
  diff = $derived(differences(this.summaryA, this.summaryB));

  /** Change one control. Day and weather apply to both scenarios; the rest only to B. */
  set(id: ControlId, value: number | string) {
    const next = applyToScenarios(this.a, this.b, id, value);
    this.a = next.a;
    this.b = next.b;
  }

  toggleCompare() {
    this.compare = !this.compare;
  }

  /** Make A a copy of B, to compare two of your own scenarios. */
  copyBToA() {
    this.a = this.b;
  }

  /** Put Today's ferry back as A, on B's day and weather. */
  todayAsA() {
    this.a = shareDay(TODAY_PARAMS, this.b);
  }

  reset() {
    this.load({ a: TODAY_PARAMS, b: BASE, compare: false });
  }

  go(sheet: SheetId) {
    this.sheet = sheet;
  }

  get url(): UrlState {
    return urlFromScenarios(this.a, this.b, this.compare);
  }

  load(s: { a: Params; b: Params; compare: boolean }) {
    this.a = s.a;
    this.b = s.b;
    this.compare = s.compare;
  }
}

export const app = new App();
