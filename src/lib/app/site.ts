/**
 * The numbers the site starts from: the code's `DEFAULTS` with the group's numbers sheet laid over them. The build
 * (`npm run numbers`, run before every `npm run build`) fetches the sheet into `src/lib/generated/numbers.json`, which
 * git ignores; without that file, as in `npm run dev` offline, the site uses the code's numbers alone.
 */
import { assumptionsFor, formulasFor, limitationsFor, suppliersFor } from '../model/assumptions';
import { DEFAULTS, type Params } from '../model/defaults';
import { applySheet, type SheetApplied, type SheetRow } from '../model/sheet';

const files = import.meta.glob<{ rows: SheetRow[] }>('../generated/numbers.json', { eager: true, import: 'default' });

// Tests always run on the code's numbers, so a local copy of the sheet can never change a test's result.
const rows: SheetRow[] = import.meta.env.MODE === 'test' ? [] : (Object.values(files)[0]?.rows ?? []);

/** The sheet's rows applied to the code's numbers, with what was used and what was skipped. */
export const SHEET: SheetApplied = applySheet(DEFAULTS, rows);

/** The site's starting numbers. Every scenario starts from these, never from `DEFAULTS` directly. */
export const BASE: Params = SHEET.params;

export const SITE_ASSUMPTIONS = assumptionsFor(BASE, SHEET.supplied);
export const SITE_FORMULAS = formulasFor(BASE);
export const SITE_SUPPLIERS = suppliersFor(BASE, SHEET.supplied);
export const SITE_LIMITATIONS = limitationsFor(BASE);
