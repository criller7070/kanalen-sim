/** Number formatting used across the UI (English, thin thousands separators). */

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
