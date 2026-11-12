import { describe, expect, it } from 'vitest';
import { allUnknown, depthFromElevation, sampleDepths, shallowest, shallowStretches } from './depth';
import { ROUTE, routeLength_m } from './route';

describe('sampling the seabed along the route', () => {
  it('returns n samples whose distance grows to the route length', () => {
    const asked: [number, number][] = [];
    const s = sampleDepths(ROUTE, 25, (p) => {
      asked.push(p);
      return 4;
    });
    expect(s).toHaveLength(25);
    expect(s[0].dist_m).toBe(0);
    expect(s.at(-1)!.dist_m).toBeCloseTo(routeLength_m(), 6);
    for (let i = 1; i < s.length; i++) expect(s[i].dist_m).toBeGreaterThan(s[i - 1].dist_m);
    expect(asked[0]).toEqual(ROUTE[0]);
    expect(asked.at(-1)![0]).toBeCloseTo(ROUTE.at(-1)![0], 9);
    expect(asked.at(-1)![1]).toBeCloseTo(ROUTE.at(-1)![1], 9);
    expect(s.every((x) => x.depth_m === 4)).toBe(true);
  });

  it('keeps a null answer null: an unknown depth is never invented', () => {
    let i = 0;
    const s = sampleDepths(ROUTE, 4, () => (i++ % 2 ? null : 3));
    expect(s.map((x) => x.depth_m)).toEqual([3, null, 3, null]);
  });

  it('asks at evenly spaced distances', () => {
    const s = sampleDepths(ROUTE, 5, () => 1);
    const step = routeLength_m() / 4;
    s.forEach((x, k) => expect(x.dist_m).toBeCloseTo(k * step, 6));
  });
});

describe('shallow stretches', () => {
  it('flags the samples shallower than the draught plus the margin, as one stretch', () => {
    const samples = [5, 3, 2.5, 6].map((depth_m, i) => ({ dist_m: i * 100, depth_m }));
    expect(shallowStretches(samples, 2.2)).toEqual([{ from_m: 100, to_m: 200 }]);
  });

  it('splits stretches at deep or unknown samples', () => {
    const samples = [2, 6, 2, null, 2].map((depth_m, i) => ({ dist_m: i * 10, depth_m }));
    expect(shallowStretches(samples, 2.2)).toEqual([
      { from_m: 0, to_m: 0 },
      { from_m: 20, to_m: 20 },
      { from_m: 40, to_m: 40 }
    ]);
  });

  it('uses the margin given', () => {
    const samples = [{ dist_m: 0, depth_m: 2.5 }];
    expect(shallowStretches(samples, 2.2, 0)).toEqual([]);
    expect(shallowStretches(samples, 2.2, 0.5)).toEqual([{ from_m: 0, to_m: 0 }]);
  });
});

describe('when the chart has no depths', () => {
  it('allUnknown is true only when every sample is null', () => {
    expect(allUnknown([{ dist_m: 0, depth_m: null }, { dist_m: 1, depth_m: null }])).toBe(true);
    expect(allUnknown([{ dist_m: 0, depth_m: null }, { dist_m: 1, depth_m: 3 }])).toBe(false);
    expect(allUnknown([])).toBe(true);
  });

  it('depthFromElevation: below sea level is a depth; at or above it, or unread, is unknown', () => {
    expect(depthFromElevation(-3.25)).toBe(3.25);
    expect(depthFromElevation(0)).toBeNull();
    expect(depthFromElevation(1.4)).toBeNull();
    expect(depthFromElevation(null)).toBeNull();
    expect(depthFromElevation(Number.NaN)).toBeNull();
  });
});

describe('the shallowest sample', () => {
  it('is the known sample with the least depth, or null when none is known', () => {
    const s = [null, 4, 2.6, 3].map((depth_m, i) => ({ dist_m: i * 100, depth_m }));
    expect(shallowest(s)).toEqual({ dist_m: 200, depth_m: 2.6 });
    expect(shallowest([{ dist_m: 0, depth_m: null }])).toBeNull();
  });
});
