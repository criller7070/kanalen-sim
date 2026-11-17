import { describe, expect, it } from 'vitest';
import { armTip, barShare, CABLE_FROM, CABLE_SOCKET, cableEnd, cablePath, DECK, filled, frameX, moduleSlots, roomStacks, UNITS_PER_METRE, waterlineShift } from './geometry';

describe('ship profile geometry', () => {
  it('frames run from x = 92 (frame 0) at 11.33 units a frame', () => {
    expect(frameX(0)).toBe(92);
    expect(frameX(72)).toBeCloseTo(907.76, 2);
  });

  it('the deck is 840 units for the 45.9 m ferry: 18.3 units a metre', () => {
    expect(UNITS_PER_METRE).toBeCloseTo(18.3, 1);
  });
});

describe('the ZPP800 arm', () => {
  it("reaches the ship's socket when plugged in", () => expect(armTip(1)).toEqual({ x: 262, y: 92 }));

  it('pulls back clear of the ship when parked', () => {
    const t = armTip(0);
    expect(t.x).toBeLessThan(DECK.from + 80);
    expect(t.y).toBeLessThan(DECK.y - 60);
  });
});

describe('modules in the two battery rooms', () => {
  it('96 modules = 2 rooms × 3 stacks × 16', () => {
    const s = moduleSlots(96);
    expect(s.filter((x) => x.room === 0)).toHaveLength(48);
    expect(Math.max(...s.map((x) => x.stack)) + 1).toBe(3);
  });

  it('81 modules: 41 + 40, last stack partial', () => {
    const s = moduleSlots(81);
    expect(s.filter((x) => x.room === 0)).toHaveLength(41);
    expect(roomStacks(81)).toEqual([
      [16, 16, 9],
      [16, 16, 8]
    ]);
  });

  it('120 modules need a fourth stack in each room', () => {
    expect(roomStacks(120)).toEqual([
      [16, 16, 16, 12],
      [16, 16, 16, 12]
    ]);
  });

  it('stacks fill bottom-up: slots 0–15 in order, then the next stack', () => {
    const s = moduleSlots(20).filter((x) => x.room === 0);
    expect(s.map((x) => [x.stack, x.slot])).toEqual([
      ...Array.from({ length: 10 }, (_, i) => [0, i])
    ]);
    expect(moduleSlots(40).filter((x) => x.room === 0).at(-1)).toEqual({ room: 0, stack: 1, slot: 3 });
  });

  it('81 % of 96 slots are filled → 78', () => expect(filled(moduleSlots(96), 81)).toBe(78));

  it('no slots filled when empty, all when full', () => {
    expect(filled(moduleSlots(96), 0)).toBe(0);
    expect(filled(moduleSlots(96), 100)).toBe(96);
  });
});

describe('waterline and bars', () => {
  it('0.625 cm at 18.3 units/m ×10 = 1.14 units', () => expect(waterlineShift(0.625, 18.3)).toBeCloseTo(1.144, 3));

  it('no shift without extra draught', () => expect(waterlineShift(0, 18.3)).toBe(0));

  it('the 6 t bar fills by share and stops at full when over the limit', () => {
    expect(barShare(3.1248, 6)).toBeCloseTo(0.5208, 4);
    expect(barShare(6.05, 6)).toBe(1);
    expect(barShare(-1, 6)).toBe(0);
    expect(barShare(1, 0)).toBe(0);
  });
});

describe("Today's shore cable", () => {
  it('lies on the quay unplugged and ends at the ship socket plugged in', () => {
    expect(cableEnd(0).x).toBeLessThan(CABLE_SOCKET.x);
    expect(cableEnd(1)).toEqual({ x: CABLE_SOCKET.x, y: CABLE_SOCKET.y });
    expect(cableEnd(7)).toEqual(cableEnd(1));
  });

  it('the path starts at the grid box and ends at the free end', () => {
    expect(cablePath(1)).toMatch(new RegExp(`^M${CABLE_FROM.x} ${CABLE_FROM.y} Q.* ${CABLE_SOCKET.x} ${CABLE_SOCKET.y}$`));
  });
});
