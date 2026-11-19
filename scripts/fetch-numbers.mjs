// Fetches the group's numbers sheet into src/lib/generated/numbers.json before every build (`npm run numbers`).
// The sheet is shared as "anyone with the link can view", so no login is needed. If it can't be read, this exits 1, the
// build fails, and Vercel keeps the site that is live. Rows that break a rule are listed and skipped, not fatal.
import { mkdir, writeFile } from 'node:fs/promises';
import { applySheet, rowsFromGviz } from '../src/lib/model/sheet.ts';
import { DEFAULTS } from '../src/lib/model/defaults.ts';

const SHEET_ID = '1HNQStnf1u2kUq5TcWkzkkfsyPcl7v6J_ME0829yVvbI';
const SHEET_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:json&sheet=Numbers&range=D6:K200&headers=0`;
const OUT = new URL('../src/lib/generated/numbers.json', import.meta.url);

let rows;
try {
  const res = await fetch(SHEET_URL);
  if (!res.ok) throw new Error(`Numbers sheet: Google answered ${res.status} ${res.statusText}`);
  rows = rowsFromGviz(await res.text());
} catch (e) {
  console.error(e instanceof Error && e.message.startsWith('Numbers sheet:') ? e.message : `Numbers sheet: could not be read (${e})`);
  process.exit(1);
}

await mkdir(new URL('.', OUT), { recursive: true });
await writeFile(OUT, JSON.stringify({ fetched: new Date().toISOString(), rows }, null, 2) + '\n');

const { supplied, skipped } = applySheet(DEFAULTS, rows);
console.log(`Numbers sheet: ${rows.length} rows read`);
for (const [code, s] of Object.entries(supplied)) {
  const value = rows.find((r) => r.code === code)?.value;
  console.log(`  used     ${code}  ${value}${s.assumption ? '  (assumption)' : ''}`);
}
for (const { code, reason } of skipped) console.log(`  skipped  ${code}: ${reason}`);
