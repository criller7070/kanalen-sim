import { describe, expect, it } from 'vitest';
import { applyScenario, DEFAULTS, type Params } from '../model/defaults';
import { simulateDay } from '../model/day';
import { economy } from '../model/economy';
import { scheduleRows } from '../model/schedule';
import { verdict } from '../model/verdict';
import { weight } from '../model/weight';
import { simulateYear } from '../model/year';
import { csvSummary, scheduleCsv } from './csv';
import { roundLitres } from './format';

/** The file the Export button writes for a scenario. */
function exportOf(p: Params): string {
  const day = simulateDay(p);
  const e = economy(p, simulateYear(p).electricShare);
  return scheduleCsv(scheduleRows(p, day), csvSummary(p, verdict(p, day, weight(p)), day, e));
}

/** The lines from the schedule's own header down. */
function scheduleLines(csv: string): string[] {
  const lines = csv.trim().split('\n');
  return lines.slice(lines.indexOf('') + 1);
}

describe('departure schedule as CSV', () => {
  const csv = exportOf(DEFAULTS);

  it('the schedule is a header and 15 lines, the first departure 06:00', () => {
    const lines = scheduleLines(csv);
    expect(lines).toHaveLength(16);
    expect(lines[0].startsWith('round_trip,')).toBe(true);
    expect(lines[1].startsWith('1,06:00')).toBe(true);
  });

  it('every schedule line has as many fields as the header', () => {
    const lines = scheduleLines(csv);
    const n = lines[0].split(',').length;
    for (const l of lines) expect(l.split(',')).toHaveLength(n);
  });

  it('marks rush and lowest rows and the overnight charge', () => {
    const lines = scheduleLines(csv);
    const header = lines[0].split(',');
    const col = (name: string) => header.indexOf(name);
    expect(lines[1].split(',')[col('rush')]).toBe('yes');
    expect(lines[4].split(',')[col('lowest')]).toBe('yes');
    expect(lines[15].split(',')[col('overnight')]).toBe('yes');
  });

  it('a day past midnight keeps its +1d clock times', () => {
    expect(exportOf({ ...DEFAULTS, cruiseSpeed_kn: 2 })).toContain('+1d');
  });
});

describe('the summary above the schedule', () => {
  const csv = exportOf(DEFAULTS);
  const lines = csv.split('\n');

  it('starts with sep=, so Excel set to Danish splits at commas', () => expect(lines[0]).toBe('sep=,'));

  it('lists the settings, in the words the controls use', () => {
    expect(lines).toContain('Battery modules,96');
    expect(lines).toContain(`Battery kWh,${DEFAULTS.batteryCapacity_kWh.toFixed(1)}`);
    expect(lines).toContain('Charger kW,1000');
    expect(lines).toContain('Speed kn,10.5');
    expect(lines).toContain('Type of day,Winter weekday');
    expect(lines).toContain('Weather,Windy');
  });

  it('gives the verdict headline, the diesel per day and the diesel saved a year, rounded to 1,000 l', () => {
    expect(lines).toContain('Verdict,Runs 100 % on battery');
    expect(lines).toContain('Diesel per day l,0');
    const saved = economy(DEFAULTS, simulateYear(DEFAULTS).electricShare).dieselAvoided_L;
    expect(lines).toContain(`Diesel saved a year l,${roundLitres(saved)}`);
    expect(roundLitres(saved) % 1000).toBe(0);
  });

  it('is a blank line away from the schedule', () => expect(lines[lines.findIndex((l) => l.startsWith('round_trip,')) - 1]).toBe(''));

  it('quotes a verdict that holds a comma or a quote', () => {
    const summary = csvSummary(DEFAULTS, { ...verdict(DEFAULTS, simulateDay(DEFAULTS), weight(DEFAULTS)), headline: 'Not feasible: over 6 t, "extra"' }, simulateDay(DEFAULTS), economy(DEFAULTS, 1));
    expect(scheduleCsv([], summary)).toContain('Verdict,"Not feasible: over 6 t, ""extra"""');
  });

  it("Today's ferry: its own settings, and diesel on the day", () => {
    const out = exportOf(applyScenario(DEFAULTS, 'today')).split('\n');
    expect(out).toContain('Battery modules,24');
    expect(out).toContain('Charger kW,39');
    const diesel = out.find((l) => l.startsWith('Diesel per day l,'))!;
    expect(Number(diesel.split(',')[1])).toBeGreaterThan(0);
  });
});
