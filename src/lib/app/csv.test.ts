import { describe, expect, it } from 'vitest';
import { DEFAULTS } from '../model/defaults';
import { simulateDay } from '../model/day';
import { scheduleRows } from '../model/schedule';
import { scheduleCsv } from './csv';

describe('departure schedule as CSV', () => {
  const rows = scheduleRows(DEFAULTS, simulateDay(DEFAULTS));

  it('scheduleCsv: header + 15 lines, first departure 06:00', () => {
    const lines = scheduleCsv(rows).trim().split('\n');
    expect(lines).toHaveLength(16);
    expect(lines[1].startsWith('1,06:00')).toBe(true);
  });

  it('every line has as many fields as the header', () => {
    const lines = scheduleCsv(rows).trim().split('\n');
    const n = lines[0].split(',').length;
    for (const l of lines) expect(l.split(',')).toHaveLength(n);
  });

  it('marks rush and lowest rows and the overnight charge', () => {
    const lines = scheduleCsv(rows).trim().split('\n');
    const header = lines[0].split(',');
    const col = (name: string) => header.indexOf(name);
    const r1 = lines[1].split(',');
    expect(r1[col('rush')]).toBe('yes');
    expect(lines[4].split(',')[col('lowest')]).toBe('yes');
    expect(lines[15].split(',')[col('overnight')]).toBe('yes');
  });

  it('a day past midnight keeps its +1d clock times', () => {
    const p = { ...DEFAULTS, cruiseSpeed_kn: 2 };
    expect(scheduleCsv(scheduleRows(p, simulateDay(p)))).toContain('+1d');
  });
});
