import { describe, expect, it } from 'vitest';
import { applyScenario, DEFAULTS } from '../model/defaults';
import { choicesFromSearch, decodeState, encodeState, panelFromSearch, scenariosFromUrl, urlFromScenarios } from './url';

describe('URL state', () => {
  it('round-trips the defaults to an empty query', () => expect(encodeState(decodeState(''))).toBe(''));

  it('decodeState clamps and ignores bad input', () => {
    const s = decodeState('m=500&c=5&v=0&d=nope&w=storm&chemistry=NMC&cmp=1');
    expect(s).toMatchObject({ modules: 120, charger_kW: 100, speed_kn: 2, dayType: 'winter-weekday', weather: 'windy', compare: true });
  });

  it('writes only what differs from the defaults', () => {
    const s = decodeState('');
    expect(encodeState({ ...s, modules: 110, weather: 'calm' })).toBe('m=110&w=calm');
  });

  it('round-trips a changed scenario and a copied A', () => {
    const s = {
      ...decodeState(''),
      modules: 84,
      charger_kW: 450,
      speed_kn: 7.5,
      dayType: 'non-stop' as const,
      compare: true,
      a: { moduleType: 'corvus-dolphin-power' as const, modules: 100, charger_kW: 600, speed_kn: 9, daytimeCharging: true }
    };
    expect(decodeState(encodeState(s))).toEqual(s);
  });

  it('ignores a malformed A and rounds modules to whole numbers', () => {
    const s = decodeState('a=banana.x.y&m=95.6');
    expect(s.a).toBeUndefined();
    expect(s.modules).toBe(96);
  });
});

describe('URL state ⇄ scenarios', () => {
  it('the defaults give B = the defaults and A = Today', () => {
    const { a, b, compare } = scenariosFromUrl(decodeState(''));
    expect(b).toEqual(DEFAULTS);
    expect(a).toEqual(applyScenario(DEFAULTS, 'today'));
    expect(compare).toBe(false);
  });

  it('A sails B’s day and weather', () => {
    const { a, b } = scenariosFromUrl(decodeState('d=winter-sun&w=calm&m=100'));
    expect(a.dayType).toBe('winter-sun');
    expect(a.refPower_kW).toBe(b.refPower_kW);
    expect(a.batteryModules).toBe(24);
  });

  it('A = Today is not written to the link; a copied A is', () => {
    const today = applyScenario(DEFAULTS, 'today');
    expect(urlFromScenarios(today, DEFAULTS, false)).toEqual(decodeState(''));
    const s = urlFromScenarios(DEFAULTS, DEFAULTS, true);
    expect(s.a).toEqual({ moduleType: 'corvus-dolphin-power', modules: 96, charger_kW: 1000, speed_kn: 10.5, daytimeCharging: true });
    expect(scenariosFromUrl(s).a).toEqual(DEFAULTS);
  });
});

describe('?panel= (for screenshots)', () => {
  it('?panel=schedule opens the departure schedule; anything else, or nothing, is the battery chart', () => {
    expect(panelFromSearch('?panel=schedule')).toBe('schedule');
    expect(panelFromSearch('?sheet=day&panel=schedule&t=540')).toBe('schedule');
    expect(panelFromSearch('?panel=chart')).toBe('chart');
    expect(panelFromSearch('?panel=nonsense')).toBe('chart');
    expect(panelFromSearch('')).toBe('chart');
  });
});

describe('?choices= (for screenshots)', () => {
  it('?choices=open starts with the Your choices side bar open; anything else, or nothing, starts it closed', () => {
    expect(choicesFromSearch('?choices=open')).toBe(true);
    expect(choicesFromSearch('?sheet=day&choices=open&t=540')).toBe(true);
    expect(choicesFromSearch('?choices=closed')).toBe(false);
    expect(choicesFromSearch('')).toBe(false);
  });
});
