import { describe, expect, it } from 'vitest';
import { applyScenario, DEFAULTS, type Params } from '../model/defaults';
import { simulateDay } from '../model/day';
import { scheduleRows } from '../model/schedule';
import { dayStarts, scheduleTimes, businessCase, chargeCell, enduranceLine, legalBadge, reserveLine, dayFacts, fmtMaybe, kr, estimates, lowestLine, momentLine, momentParts, num, priceInputs, roundLitres, verdictLines, windowMarks } from './format';
import { V2 } from '../model/fixtures';
import { assumptionsFor } from '../model/assumptions';
import { applySheet } from '../model/sheet';
import { economy } from '../model/economy';
import { emergency } from '../model/emergency';
import { simulateYear } from '../model/year';
import { stateAt } from '../model/day';

describe('format', () => {
  it('fmtMaybe never prints NaN, null or ∞', () => {
    expect(fmtMaybe(null, kr, 'battery price not yet known')).toBe('Unknown – battery price not yet known');
    expect(fmtMaybe(Infinity, kr, 'no saving')).toBe('Unknown – no saving');
    expect(fmtMaybe(Number.NaN, kr, 'no saving')).toBe('Unknown – no saving');
  });

  it('fmtMaybe formats a known number', () => expect(fmtMaybe(950, kr, 'x')).toBe('950 kr'));

  it('num uses a typographic minus and never "-0"', () => {
    expect(num(-3)).toBe('−3');
    expect(num(-0.2)).toBe('0');
  });
});

describe('dayFacts', () => {
  const facts = (p: Params) => dayFacts(scheduleRows(p, simulateDay(p)));

  it('sums up the default winter weekday', () =>
    expect(facts(DEFAULTS)).toBe('15 round trips · 15 fully on battery · round trip 32 min · charging 101–211 kWh per round trip'));

  it('says so when Today never charges by day', () =>
    expect(facts(applyScenario(DEFAULTS, 'today'))).toBe('15 round trips · 0 fully on battery · round trip 32 min · no charging by day'));

  it('shows one figure when every stop charges the same', () =>
    expect(facts({ ...DEFAULTS, dayType: 'non-stop' })).toBe('23 round trips · 14 fully on battery · round trip 32 min · charging 101 kWh per round trip'));
});

describe('verdictLines', () => {
  it('keeps a one-part headline whole', () => expect(verdictLines('Runs 100 % on battery')).toEqual({ headline: 'Runs 100 % on battery', limit: '' }));

  it('puts the broken limit under "Not feasible"', () =>
    expect(verdictLines('Not feasible: over the 6 t extra-weight limit')).toEqual({ headline: 'Not feasible', limit: 'Over the 6 t extra-weight limit' }));
});

describe('departure schedule charging cell', () => {
  const rows = scheduleRows(DEFAULTS, simulateDay(DEFAULTS));

  it('a rush-hour stop that does not fill: kWh added and the minutes', () => expect(chargeCell(rows[0])).toBe('+101 kWh · 7 min'));

  it('a stop that fills: when it is full, of how many minutes', () => {
    expect(chargeCell(rows[4])).toBe('+128 kWh · full after 9 of 27 min');
    expect(chargeCell(rows[3])).toBe('+211 kWh · full after 15 of 27 min');
  });

  it('the last row is the night at Thyborøn, and says whether it refills', () => {
    expect(chargeCell(rows.at(-1)!)).toBe('Overnight at Thyborøn · refills');
    expect(chargeCell({ ...rows.at(-1)!, fullAfter_min: null })).toBe('Overnight at Thyborøn · not full by morning');
  });

  it('no charger by day: says so instead of "+0 kWh"', () => {
    expect(chargeCell({ ...rows[0], chargePower_kW: 0, added_kWh: 0 })).toBe('No charging by day');
  });
});

describe('departure schedule past midnight', () => {
  const slow = { ...DEFAULTS, dayType: 'non-stop' as const, cruiseSpeed_kn: 2 };
  const rows = scheduleRows(slow, simulateDay(slow));
  const first = scheduleRows(DEFAULTS, simulateDay(DEFAULTS));

  it('an ordinary day has no day change anywhere', () => {
    expect(dayStarts(first).every((d) => d === null)).toBe(true);
    expect(scheduleTimes(first[0]).map((c) => c.plus)).toEqual([0, 0, 0, 0]);
  });

  it('marks the first row that starts after midnight, once per day', () => {
    const marks = dayStarts(rows);
    const days = marks.filter((d) => d !== null);
    expect(days.length).toBeGreaterThan(0);
    expect(days[0]).toBe(1);
    expect(new Set(days).size).toBe(days.length);
    const i = marks.findIndex((d) => d === 1);
    expect(rows[i].departThyboron).toBeGreaterThanOrEqual(1440);
    expect(rows[i - 1].departThyboron).toBeLessThan(1440);
  });

  it('cells keep plain HH:MM and carry the day change as a separate +1', () => {
    for (const r of rows) for (const c of scheduleTimes(r)) expect(c.text).toMatch(/^\d{2}:\d{2}$/);
    // A round trip that leaves before midnight and gets back after it: only the late cells say +1.
    const crossing = rows.find((r) => r.departThyboron < 1440 && r.arriveThyboron >= 1440)!;
    expect(crossing).toBeDefined();
    const cells = scheduleTimes(crossing);
    expect(cells[0].plus).toBe(0);
    expect(cells[3].plus).toBe(1);
  });
});

describe('the chart tooltip line', () => {
  const day = simulateDay(DEFAULTS);

  it('08:45 at Thyborøn, charging', () => expect(momentLine(stateAt(day, 525), 1)).toMatch(/^08:45 · Thyborøn · charging · \d+ kWh · \d+ %$/));

  it('06:06 at sea, sailing to Agger', () => expect(momentLine(stateAt(day, 366), 1)).toMatch(/^06:06 · at sea · sailing to Agger · /));

  it('at Agger, docked without a charger', () => expect(momentLine(stateAt(day, 375), 1)).toMatch(/^06:15 · Agger · at the quay · /));

  it('the plug minute before a departure is unplugging, after arriving it is plugging in', () => {
    const rows = scheduleRows(DEFAULTS, day);
    expect(momentLine(stateAt(day, rows[3].arriveThyboron + 0.25), 1)).toContain('plugging in');
    expect(momentLine(stateAt(day, rows[4].departThyboron - 0.25), 1)).toContain('unplugging');
  });

  it('momentParts gives the place and activity on their own, for the play bar', () => {
    expect(momentParts(stateAt(day, 525), 1)).toMatchObject({ time: '08:45', place: 'Thyborøn', activity: 'charging' });
  });

  it('diesel is named when the generators run', () => {
    const p = applyScenario(DEFAULTS, 'today');
    const d = simulateDay(p);
    const t = d.segments.find((s) => s.diesel_kW > 0 && s.kind === 'sail')!.t0 + 0.1;
    expect(momentLine(stateAt(d, t), p.plugTime_min)).toContain('on diesel');
  });
});

describe('the lowest-battery line over the chart', () => {
  const rows = scheduleRows(DEFAULTS, simulateDay(DEFAULTS));
  it('names both lowest returns', () => expect(lowestLine(rows)).toBe('lowest 56 % at 08:32 and 17:32'));
  it('many lowest returns are counted, not listed', () => {
    expect(lowestLine(rows.map((r) => ({ ...r, lowest: true, socReturn_pct: 10 })))).toBe('lowest 10 % at 06:32 and 14 more');
  });
  it('no rows, no line', () => expect(lowestLine([])).toBe(''));
});

describe('the Economy sheet figures', () => {
  const unknown = economy(DEFAULTS, simulateYear(DEFAULTS).electricShare);
  /** Regression only: v2's spreadsheet numbers and placeholder prices, never a default (see fixtures.ts). */
  const V2_PRICED: Params = { ...V2, batteryPrice_eurPerKWh: 700, dieselPrice_krPerL: 8 };
  const priced = economy(V2_PRICED, simulateYear(V2).electricShare);

  it('every business-case figure reads Unknown while no price has a source', () => {
    const rows = businessCase(unknown);
    expect(rows.length).toBe(7);
    for (const r of rows) {
      expect(r.value, r.label).toBe('Unknown – no sourced prices yet');
      expect(r.known).toBe(false);
    }
  });

  it('names what is missing when only one or two inputs are', () => {
    const rows = businessCase(economy({ ...V2, batteryPrice_eurPerKWh: 700 }, 1));
    const shown = rows.filter((r) => !r.known);
    expect(shown.length).toBeGreaterThan(0);
    for (const r of shown) expect(r.value).toBe('Unknown – needs the diesel price');
  });

  it('shows the figures once nothing is missing, and never NaN, null or ∞', () => {
    for (const r of businessCase(priced)) {
      expect(r.known, r.label).toBe(true);
      expect(r.value, r.label).not.toMatch(/NaN|null|∞|Unknown/);
    }
  });

  it('a scenario that saves nothing reads "Does not pay back", not a number', () => {
    const none = businessCase({ ...priced, payback_years: Infinity });
    expect(none.find((r) => r.label === 'Payback')).toMatchObject({ value: 'Does not pay back', known: true });
  });

  it('the estimates need no price, and each says what it rests on', () => {
    const rows = estimates(unknown, DEFAULTS);
    expect(rows.map((r) => r.label)).toEqual(['Diesel saved a year', 'CO₂ saved a year', 'Electricity from the grid']);
    for (const r of rows) {
      expect(r.value, r.label).not.toMatch(/NaN|null|∞|Unknown/);
      expect(r.basis, r.label).toBeTruthy();
    }
    expect(rows[0].value).toBe(`${num(roundLitres(unknown.dieselAvoided_L))} l`);
    expect(rows[0].value).toMatch(/^16[0-9],000 l$/);
    expect(rows[0].basis).toBe("Today's 168,000 l a year (27 days of October 2026, scaled up) × 99 % of the year on battery");
    expect(rows[1].basis).toBe('2.64 kg per litre of diesel, less 69.3 g per kWh from the grid (Energistyrelsen)');
    expect(rows[2].basis).toBe("Today's 704 MWh a year × 99 % ÷ 92 % charging efficiency (assumed)");
  });

  it('the estimates are rounded to what they can carry: 1,000 l, 10 t, 10 MWh', () => {
    const rows = estimates(unknown, DEFAULTS);
    expect(rows[1].value).toBe(`${num(Math.round(unknown.co2Saved_t / 10) * 10)} t`);
    expect(rows[2].value).toBe(`${num(Math.round(unknown.grid_MWh / 10) * 10)} MWh a year`);
  });

  it('the share in the diesel basis never says 100 % while diesel is still used', () => {
    expect(estimates({ ...unknown, electricShare: 0.996 }, DEFAULTS)[0].basis).toMatch(/× 99 % of the year on battery$/);
    expect(estimates({ ...unknown, electricShare: 1 }, DEFAULTS)[0].basis).toMatch(/× 100 % of the year on battery$/);
  });

  it('roundLitres rounds yearly diesel to the nearest 1,000 l', () => {
    expect(roundLitres(166_945)).toBe(167_000);
    expect(roundLitres(1_055)).toBe(1_000);
    expect(roundLitres(499)).toBe(0);
    expect(roundLitres(168_000)).toBe(168_000);
  });

  it('every price the business case needs reads "Unknown – ask …", with who can supply it, except the tower estimate', () => {
    const rows = priceInputs(DEFAULTS);
    expect(rows.length).toBe(17);
    for (const r of rows.filter((x) => x.label !== 'Connector tower (ZPP800)')) {
      expect(r.known, r.label).toBe(false);
      expect(r.value, r.label).toMatch(/^Unknown – ask \S/);
    }
    const tower = rows.find((r) => r.label === 'Connector tower (ZPP800)')!;
    expect(tower).toMatchObject({ known: true, value: '7.2 mio. kr' });
    expect(tower.basis).toMatch(/^Group estimate: 6 × Zinus's quote for the ZPP500MCS/);
    expect(rows.find((r) => r.label === 'Power cabinet behind it')!.value).toBe('Unknown – ask Alpitronic');
    const ask = (label: string) => rows.find((r) => r.label === label)!.value;
    expect(ask('Battery price')).toBe('Unknown – ask Corvus');
    expect(ask('Grid connection')).toBe('Unknown – ask NOE');
    expect(ask('Transformer and cable, if needed')).toBe('Unknown – ask NOE');
    expect(ask('Diesel price the operator pays')).toBe('Unknown – ask the operator');
  });

  it('a price shows its number once defaults.ts holds one', () => {
    const rows = priceInputs(V2_PRICED);
    const show = (label: string) => rows.find((r) => r.label === label)!.value;
    expect(rows.every((r) => r.known)).toBe(true);
    expect(show('Battery price')).toBe('€700 per kWh');
    expect(show('Diesel price the operator pays')).toBe('8 kr per litre');
    expect(show('Grid connection')).toBe('1,310,000 kr per MVA × 1.05 MVA');
    expect(show('Loan terms')).toBe('3 % over 15 years');
  });
});

describe('the Emergency sheet lines', () => {
  const em = emergency(DEFAULTS, simulateDay(DEFAULTS));

  it('endurance reads "Not verified – fuel tank capacity unknown" until the tank is known', () => {
    expect(enduranceLine(em)).toBe('Not verified – fuel tank capacity unknown');
  });

  it('with a known tank the endurance is hours, against the target', () => {
    expect(enduranceLine({ ...em, endurance_h: 12.46, verified: true })).toBe('12.5 h of diesel-only sailing');
  });

  it('the reserve line gives the crossings at the lowest point of the day and after the last departure', () => {
    expect(reserveLine(em)).toMatch(/^4 crossings at the day's lowest point · [0-9]+ crossings? after the last departure$/);
    expect(reserveLine({ ...em, unscheduledAtLowest: 1, unscheduledAfterLast: 1 })).toBe("1 crossing at the day's lowest point · 1 crossing after the last departure");
    expect(reserveLine({ ...em, unscheduledAtLowest: 0, unscheduledAfterLast: 0 })).toBe("No crossing at the day's lowest point · none after the last departure");
  });

  it('the legal badge says Unchanged or Not verified, never "compliant" or "approved"', () => {
    expect(legalBadge('unchanged')).toBe('Unchanged');
    expect(legalBadge('not verified')).toBe('Not verified');
  });
});

describe('prices from the group sheet', () => {
  it("a price from the sheet shows the sheet's source as its basis", () => {
    const applied = applySheet(DEFAULTS, [{ code: 'batteryPrice_eurPerKWh', value: 600, source: 'Quote from Corvus, 20 Nov 2026', date: '20 Nov 2026' }]);
    const battery = priceInputs(applied.params, assumptionsFor(applied.params, applied.supplied)).find((f) => f.label === 'Battery price');
    expect(battery).toMatchObject({ known: true, value: '€600 per kWh', basis: 'Quote from Corvus, 20 Nov 2026 (20 Nov 2026)' });
  });
});

describe('the battery window marks', () => {
  it('follow the window in use', () => {
    expect(windowMarks(DEFAULTS)).toEqual([
      { pct: 90, label: 'max 90 %', kind: 'max' },
      { pct: 10, label: 'min 10 %', kind: 'min' }
    ]);
    expect(windowMarks({ socMin_pct: 20, socMax_pct: 80 }).map((m) => m.label)).toEqual(['max 80 %', 'min 20 %']);
  });
});
