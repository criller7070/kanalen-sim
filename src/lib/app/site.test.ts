import { describe, expect, it } from 'vitest';
import { ASSUMPTIONS } from '../model/assumptions';
import { DEFAULTS } from '../model/defaults';
import { BASE, SITE_ASSUMPTIONS } from './site';

describe('the site starting numbers', () => {
  it("tests run on the code's numbers, whatever the sheet holds", () => {
    expect(BASE).toEqual(DEFAULTS);
    expect(SITE_ASSUMPTIONS).toEqual(ASSUMPTIONS);
  });
});
