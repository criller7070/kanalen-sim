import { describe, expect, it } from 'vitest';
import { applyScenario, DEFAULTS, type Params } from '../model/defaults';
import { simulateDay } from '../model/day';
import { scheduleRows } from '../model/schedule';
import { dayStarts, scheduleTimes, businessCase, chargeCell, enduranceLine, legalBadge, reserveLine, dayFacts, fmtMaybe, investmentItems, kr, knownFigures, lowestLine, momentLine, momentParts, num, priceRows, roundLitres, verdictLines } from './format';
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
  const priced = economy({ ...DEFAULTS, batteryPrice_eurPerKWh: 700, dieselPrice_krPerL: 8 }, simulateYear(DEFAULTS).electricShare);

  it('every displayed business-case figure formats to Unknown with unknown prices', () => {
    const rows = businessCase(unknown);
    expect(rows.length).toBeGreaterThanOrEqual(5);
    for (const r of rows) {
      expect(r.value, r.label).toMatch(/^Unknown – needs battery and diesel price$/);
      expect(r.known).toBe(false);
    }
  });

  it('names only the price that is missing', () => {
    const rows = businessCase(economy({ ...DEFAULTS, batteryPrice_eurPerKWh: 700 }, 1));
    const shown = rows.filter((r) => !r.known);
    expect(shown.length).toBeGreaterThan(0);
    for (const r of shown) expect(r.value).toBe('Unknown – needs diesel price');
  });

  it('shows the figures once both prices are known, and never NaN, null or ∞', () => {
    for (const r of businessCase(priced)) {
      expect(r.known, r.label).toBe(true);
      expect(r.value, r.label).not.toMatch(/NaN|null|∞|Unknown/);
    }
  });

  it('a scenario that saves nothing reads "Does not pay back", not a number', () => {
    const none = businessCase({ ...priced, payback_years: Infinity });
    expect(none.find((r) => r.label === 'Payback')).toMatchObject({ value: 'Does not pay back', known: true });
  });

  it('what we know still shows with unknown prices: litres, CO₂, grid MWh, electricity, the investment excluding the battery', () => {
    const rows = knownFigures(unknown);
    expect(rows.map((r) => r.label)).toEqual(['Diesel saved a year', 'CO₂ saved a year', 'Electricity from the grid', 'Electricity cost', 'Investment excluding the battery, before contingency and grant']);
    for (const r of rows) expect(r.value, r.label).not.toMatch(/NaN|null|∞|Unknown/);
    expect(rows[0].value).toBe(`${num(Math.round(unknown.dieselAvoided_L / 1000) * 1000)} l`);
    expect(rows[0].value).toMatch(/^16[0-9],000 l$/);
    expect(rows[4].value).toBe('13.48 mio. kr');
  });

  it('roundLitres rounds yearly diesel to the nearest 1,000 l', () => {
    expect(roundLitres(166_945)).toBe(167_000);
    expect(roundLitres(1_055)).toBe(1_000);
    expect(roundLitres(499)).toBe(0);
    expect(roundLitres(168_000)).toBe(168_000);
  });

  it('the investment items put the unknown battery first as Unknown, and the rest as v2 numbers', () => {
    const items = investmentItems(unknown.investment);
    expect(items[0]).toEqual({ label: 'Battery', value: 'Unknown – battery price', known: false });
    expect(items.slice(1).every((r) => r.known)).toBe(true);
    expect(items.map((r) => r.label)).toContain('Ship integration');
  });

  it('unknown prices read "Unknown – not yet obtained" and a known one reads its number', () => {
    expect(priceRows(DEFAULTS).map((r) => r.value)).toEqual(['Unknown – not yet obtained', 'Unknown – not yet obtained']);
    const [battery, diesel] = priceRows({ ...DEFAULTS, batteryPrice_eurPerKWh: 700, dieselPrice_krPerL: 8 });
    expect(battery.value).toBe('€700 per kWh');
    expect(diesel.value).toBe('8 kr per litre');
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
