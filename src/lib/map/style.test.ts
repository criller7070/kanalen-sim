import { describe, expect, it } from 'vitest';
import { FALLBACK, paletteFor, resolveStyle, SEA_CHART_STYLE } from './style';

describe('resolveStyle', () => {
  it('resolveStyle falls back on network error, 500 and bad JSON', async () => {
    for (const f of [
      () => Promise.reject(new Error('offline')),
      () => Promise.resolve(new Response('x', { status: 500 })),
      () => Promise.resolve(new Response('not json'))
    ])
      expect((await resolveStyle(f as typeof fetch)).kind).toBe('fallback');
  });

  it('falls back on JSON that is not a style', async () => {
    const f = () => Promise.resolve(new Response('{"hello":1}'));
    expect((await resolveStyle(f as typeof fetch)).kind).toBe('fallback');
  });

  it('the fallback is OpenFreeMap positron with the OpenSeaMap seamarks', async () => {
    const r = await resolveStyle((() => Promise.reject(new Error('offline'))) as typeof fetch);
    expect(r.kind).toBe('fallback');
    expect(FALLBACK.base).toBe('https://tiles.openfreemap.org/styles/positron');
    expect(FALLBACK.seamarks).toBe('https://tiles.openseamap.org/seamark/{z}/{x}/{y}.png');
  });

  it('asks for the Open Waters sea chart', async () => {
    let asked = '';
    const f = (url: string) => {
      asked = url;
      return Promise.reject(new Error('offline'));
    };
    await resolveStyle(f as unknown as typeof fetch);
    expect(asked).toBe(SEA_CHART_STYLE);
    expect(SEA_CHART_STYLE).toBe('https://tiles.openwaters.io/seamap/style.json');
  });
});

describe('the drawing palette for positron', () => {
  it('paper background, sea-tint water, pale land, hairline roads, ink-2 labels', () => {
    expect(paletteFor({ id: 'background', type: 'background' })).toEqual([['background-color', '#F8F9F7']]);
    expect(paletteFor({ id: 'water', type: 'fill' })).toEqual([['fill-color', '#DCEBF0']]);
    expect(paletteFor({ id: 'landuse_park', type: 'fill' })).toEqual([['fill-color', '#EEF2F0']]);
    expect(paletteFor({ id: 'waterway', type: 'line' })).toEqual([['line-color', '#B9D4DE']]);
    expect(paletteFor({ id: 'highway_minor', type: 'line' })).toEqual([['line-color', '#D3DCE0']]);
    expect(paletteFor({ id: 'place_town', type: 'symbol' })).toEqual([
      ['text-color', '#3F5868'],
      ['text-halo-color', '#F8F9F7']
    ]);
  });

  it('leaves other layer types alone', () => {
    expect(paletteFor({ id: 'hillshade', type: 'hillshade' })).toEqual([]);
  });
});
