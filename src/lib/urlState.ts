/**
 * Scenario ⇄ URL query string. Only knobs that differ from `DEFAULTS` are written, so a fresh link is short
 * and a shared link reproduces the scenario exactly. Unknown or invalid values are ignored on decode.
 */
import { CHEMISTRIES, DEFAULTS, TIMETABLE, type Params } from './defaults';
import { parseTime } from './model';

type Key = keyof Params;

const ENUMS: Partial<Record<Key, readonly string[]>> = {
  chemistry: Object.keys(CHEMISTRIES),
  dayType: [...Object.keys(TIMETABLE), 'custom'],
  currentType: ['DC', 'AC']
};
const TIMES: Key[] = ['customFirst', 'customLast'];

const tidy = (n: number) => String(Number(n.toPrecision(12)));

export function encodeParams(p: Params, extra: Record<string, string> = {}): string {
  const q = new URLSearchParams();
  for (const key of Object.keys(DEFAULTS) as Key[]) {
    const v = p[key];
    if (v === DEFAULTS[key]) continue;
    if (typeof v === 'boolean') q.set(key, v ? '1' : '0');
    else if (typeof v === 'number') {
      if (Number.isFinite(v)) q.set(key, tidy(v));
    } else q.set(key, v);
  }
  for (const [k, v] of Object.entries(extra)) q.set(k, v);
  return q.toString();
}

export function decodeParams(search: string | URLSearchParams, base: Params = DEFAULTS): Params {
  const q = typeof search === 'string' ? new URLSearchParams(search) : search;
  const out: Record<string, unknown> = { ...base };
  for (const key of Object.keys(DEFAULTS) as Key[]) {
    const raw = q.get(key);
    if (raw === null) continue;
    const def = DEFAULTS[key];
    if (typeof def === 'boolean') {
      if (raw === '1' || raw === 'true') out[key] = true;
      else if (raw === '0' || raw === 'false') out[key] = false;
    } else if (typeof def === 'number') {
      const n = Number(raw);
      if (raw.trim() !== '' && Number.isFinite(n)) out[key] = n;
    } else if (ENUMS[key]) {
      if (ENUMS[key]!.includes(raw)) out[key] = raw;
    } else if (TIMES.includes(key)) {
      if (Number.isFinite(parseTime(raw))) out[key] = raw;
    }
  }
  return out as unknown as Params;
}
