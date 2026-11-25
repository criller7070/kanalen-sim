/**
 * The scenario in the share link. Only values that differ from the defaults are written (`m c v d w cmp`), so a
 * fresh link is short. Decoding clamps every number and ignores anything unknown, including v1 keys.
 */
import { applyScenario, DEFAULTS, MODULES, withModules, type DayTypeId, type ModuleTypeId, type Params, type WeatherId } from '../model/defaults';
import { CHARGER_RANGE, MODULE_RANGE, SPEED_RANGE } from '../model/defaults';
import { clamp, isDayType, isWeather, setControl, shareDay } from './controls';
import { BASE } from './site';

/** Scenario A when it is not Today (after "copy B to A"). */
export interface UrlA {
  moduleType: ModuleTypeId;
  modules: number;
  charger_kW: number;
  speed_kn: number;
  daytimeCharging: boolean;
}

export interface UrlState {
  modules: number;
  charger_kW: number;
  speed_kn: number;
  dayType: DayTypeId;
  weather: WeatherId;
  compare: boolean;
  a?: UrlA;
}

const DEFAULT_STATE: UrlState = {
  modules: DEFAULTS.batteryModules,
  charger_kW: DEFAULTS.charger_kW,
  speed_kn: DEFAULTS.cruiseSpeed_kn,
  dayType: DEFAULTS.dayType,
  weather: DEFAULTS.weather,
  compare: false
};

const tidy = (n: number) => String(Number(n.toPrecision(12)));

/** A finite number from a query value, or null. */
function number(raw: string | null | undefined): number | null {
  if (raw == null || raw.trim() === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

const modulesOf = (n: number) => Math.round(clamp(n, MODULE_RANGE.min, MODULE_RANGE.max));
const chargerOf = (n: number) => Math.round(clamp(n, CHARGER_RANGE.min, CHARGER_RANGE.max));
const speedOf = (n: number) => clamp(n, SPEED_RANGE.min, SPEED_RANGE.max);

const encodeA = (a: UrlA) => [a.moduleType, a.modules, a.charger_kW, tidy(a.speed_kn), a.daytimeCharging ? 1 : 0].join('.');

/** Today's battery has 24 modules, below the B range, so A's modules are only kept positive and whole. */
function decodeA(raw: string | null): UrlA | undefined {
  if (!raw) return undefined;
  const [type, m, c, v, day] = raw.split('.');
  const modules = number(m);
  const charger = number(c);
  const speed = number(v);
  if (!Object.hasOwn(MODULES, type) || modules === null || modules < 1 || charger === null || speed === null) return undefined;
  if (day !== '0' && day !== '1') return undefined;
  return {
    moduleType: type as ModuleTypeId,
    modules: Math.round(Math.min(modules, MODULE_RANGE.max)),
    charger_kW: Math.round(clamp(charger, 0, CHARGER_RANGE.max)),
    speed_kn: speedOf(speed),
    daytimeCharging: day === '1'
  };
}

export function encodeState(s: UrlState): string {
  const q = new URLSearchParams();
  if (s.modules !== DEFAULT_STATE.modules) q.set('m', String(s.modules));
  if (s.charger_kW !== DEFAULT_STATE.charger_kW) q.set('c', String(s.charger_kW));
  if (s.speed_kn !== DEFAULT_STATE.speed_kn) q.set('v', tidy(s.speed_kn));
  if (s.dayType !== DEFAULT_STATE.dayType) q.set('d', s.dayType);
  if (s.weather !== DEFAULT_STATE.weather) q.set('w', s.weather);
  if (s.compare) q.set('cmp', '1');
  if (s.a) q.set('a', encodeA(s.a));
  return q.toString();
}

export function decodeState(search: string): UrlState {
  const q = new URLSearchParams(search);
  const s: UrlState = { ...DEFAULT_STATE };
  const m = number(q.get('m'));
  const c = number(q.get('c'));
  const v = number(q.get('v'));
  if (m !== null) s.modules = modulesOf(m);
  if (c !== null) s.charger_kW = chargerOf(c);
  if (v !== null) s.speed_kn = speedOf(v);
  const d = q.get('d');
  const w = q.get('w');
  if (isDayType(d)) s.dayType = d;
  if (isWeather(w)) s.weather = w;
  s.compare = q.get('cmp') === '1';
  const a = decodeA(q.get('a'));
  if (a) s.a = a;
  return s;
}

/** Today's ferry: scenario A until "copy B to A". */
export const TODAY_PARAMS: Params = applyScenario(BASE, 'today');

function aOf(p: Params): UrlA {
  return { moduleType: p.moduleType, modules: p.batteryModules, charger_kW: p.charger_kW, speed_kn: p.cruiseSpeed_kn, daytimeCharging: p.daytimeCharging };
}

const sameA = (x: UrlA, y: UrlA) => (Object.keys(x) as (keyof UrlA)[]).every((k) => x[k] === y[k]);

/** The scenarios a link describes. A always sails B's day and weather. */
export function scenariosFromUrl(s: UrlState): { a: Params; b: Params; compare: boolean } {
  let b = BASE;
  b = setControl(b, 'modules', s.modules);
  b = setControl(b, 'charger', s.charger_kW);
  b = setControl(b, 'speed', s.speed_kn);
  b = setControl(b, 'dayType', s.dayType);
  b = setControl(b, 'weather', s.weather);
  const a = s.a
    ? {
        ...withModules(TODAY_PARAMS, s.a.modules, s.a.moduleType),
        charger_kW: s.a.charger_kW,
        cruiseSpeed_kn: s.a.speed_kn,
        daytimeCharging: s.a.daytimeCharging
      }
    : TODAY_PARAMS;
  return { a: shareDay(a, b), b, compare: s.compare };
}

/** The link for the scenarios. A is left out while it is Today. */
export function urlFromScenarios(a: Params, b: Params, compare: boolean): UrlState {
  const s: UrlState = {
    modules: b.batteryModules,
    charger_kW: b.charger_kW,
    speed_kn: b.cruiseSpeed_kn,
    dayType: b.dayType,
    weather: b.weather,
    compare
  };
  const ua = aOf(a);
  if (!sameA(ua, aOf(TODAY_PARAMS))) s.a = ua;
  return s;
}

/** The bottom band's middle panel an address asks for: `?panel=schedule`, otherwise the battery chart. Read once, never written back. */
export function panelFromSearch(search: string): 'chart' | 'schedule' {
  return new URLSearchParams(search).get('panel') === 'schedule' ? 'schedule' : 'chart';
}

/** Whether an address asks for the Your choices side bar to start open: `?choices=open`. Read once, never written back. */
export function choicesFromSearch(search: string): boolean {
  return new URLSearchParams(search).get('choices') === 'open';
}
