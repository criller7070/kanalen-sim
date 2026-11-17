import { describe, expect, it } from 'vitest';
import { allUnknown, BERTH_ZONE_M, berthZones, depthFromElevation, inBerthZone, openWater, sampleDepths } from './depth';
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

describe('the berth and approach zones', () => {
  it('are the first and last 300 m of the route, measured along it', () => {
    expect(BERTH_ZONE_M).toBe(300);
    expect(berthZones(2963)).toEqual([
      { from_m: 0, to_m: 300 },
      { from_m: 2663, to_m: 2963 }
    ]);
  });

  it('on a route shorter than two zones, share the route and never overlap', () => {
    expect(berthZones(400)).toEqual([
      { from_m: 0, to_m: 200 },
      { from_m: 200, to_m: 400 }
    ]);
  });

  it('inBerthZone is true up to and including 300 m from either end, false in open water', () => {
    expect(inBerthZone(0, 2963)).toBe(true);
    expect(inBerthZone(300, 2963)).toBe(true);
    expect(inBerthZone(301, 2963)).toBe(false);
    expect(inBerthZone(2662, 2963)).toBe(false);
    expect(inBerthZone(2663, 2963)).toBe(true);
    expect(inBerthZone(2963, 2963)).toBe(true);
  });

  it('openWater drops the berth samples, so a shallow berth reading is not information', () => {
    const samples = [0.5, 1.2, 3, 2.6, 3.1, 1.0].map((depth_m, i) => ({ dist_m: i * 200, depth_m }));
    const open = openWater(samples, 1000);
    expect(open.map((s) => s.dist_m)).toEqual([400, 600]);
    expect(open.map((s) => s.depth_m)).toEqual([3, 2.6]);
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
