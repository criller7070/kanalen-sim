import { describe, expect, it } from 'vitest';
import { bearingAt, distance_m, fitToBox, pointAt, ROUTE, routeLength_m } from './route';

describe('the route', () => {
  it('route endpoints and length ≈ 2.9 km', () => {
    expect(pointAt(0)).toEqual(ROUTE[0]);
    expect(pointAt(1)).toEqual(ROUTE.at(-1));
    expect(routeLength_m()).toBeGreaterThan(2700);
    expect(routeLength_m()).toBeLessThan(3100);
  });

  it('main leg heads north-east', () => {
    const b = bearingAt(0.6);
    expect(b).toBeGreaterThan(10);
    expect(b).toBeLessThan(40);
  });

  it('has the 13 points of OSM way 27832399, Thyborøn first', () => {
    expect(ROUTE).toHaveLength(13);
    expect(ROUTE[0]).toEqual([8.22492, 56.68448]);
    expect(ROUTE[12]).toEqual([8.24726, 56.70177]);
  });

  it('clamps positions outside 0–1 to the berths', () => {
    expect(pointAt(-0.5)).toEqual(ROUTE[0]);
    expect(pointAt(2)).toEqual(ROUTE[12]);
  });

  it('moves linearly by distance: halfway is between the end points', () => {
    const [lng, lat] = pointAt(0.5);
    expect(lng).toBeGreaterThan(ROUTE[0][0]);
    expect(lng).toBeLessThan(ROUTE[12][0]);
    expect(lat).toBeGreaterThan(ROUTE[0][1]);
    expect(lat).toBeLessThan(ROUTE[12][1]);
  });

  it('first leg out of Thyborøn heads east, bearings stay in 0–360', () => {
    const b = bearingAt(0.02);
    expect(b).toBeGreaterThan(80);
    expect(b).toBeLessThan(110);
    for (const x of [0, 0.25, 0.5, 0.75, 1]) {
      expect(bearingAt(x)).toBeGreaterThanOrEqual(0);
      expect(bearingAt(x)).toBeLessThan(360);
    }
  });
});

describe('the route drawn without a map', () => {
  it('fits the route inside the box with its padding, north up', () => {
    const pts = ROUTE.map(fitToBox(200, 100, 10));
    for (const [x, y] of pts) {
      expect(x).toBeGreaterThanOrEqual(10 - 1e-9);
      expect(x).toBeLessThanOrEqual(190 + 1e-9);
      expect(y).toBeGreaterThanOrEqual(10 - 1e-9);
      expect(y).toBeLessThanOrEqual(90 + 1e-9);
    }
    // Agger is north-east of Thyborøn: right and up on the screen.
    expect(pts[12][0]).toBeGreaterThan(pts[0][0]);
    expect(pts[12][1]).toBeLessThan(pts[0][1]);
  });

  it('keeps the shape: one screen unit is the same distance across and up', () => {
    const f = fitToBox(400, 400, 0);
    const [ax, ay] = f(ROUTE[0]);
    const [bx, by] = f(ROUTE[12]);
    const screen = Math.hypot(bx - ax, by - ay);
    const scale = screen / distance_m(ROUTE[0], ROUTE[12]);
    const [cx, cy] = f(ROUTE[6]);
    expect(Math.hypot(cx - ax, cy - ay) / distance_m(ROUTE[0], ROUTE[6])).toBeCloseTo(scale, 2);
  });
});
