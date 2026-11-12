/**
 * Emergency figures for the Emergency sheet (spec §10). This is not a regulatory assessment: anything we have no
 * data for is "not verified", and nothing here claims compliance.
 */
import type { Params } from './defaults';
import type { DayResult } from './day';

const DMA = 'DMA Notice D II-1 D (EU Directive 2009/45/EC)';

export interface LegalCheck {
  id: string;
  rule: string;
  requirement: string;
  /** `unchanged`: keeping the diesel generators leaves it as it is. `not verified`: we lack the data. */
  status: 'unchanged' | 'not verified';
  source: string;
}

/** What the rules require, from DMA Notice D II-1 D. SOLAS does not apply directly to domestic voyages. */
export const LEGAL_CHECKS: LegalCheck[] = [
  {
    id: 'emergency-power',
    rule: 'Emergency power source',
    requirement:
      'Keeps the safety services running (fire and bilge pump, emergency lighting, navigation lights, communications, alarms, fire detection) for 12 h (class B), 6 h (class C) or 3 h (class D). Does not include propulsion. The route class is not verified.',
    status: 'not verified',
    source: DMA
  },
  {
    id: 'propulsion-restart',
    rule: 'Propulsion after a blackout',
    requirement: 'Propulsion can be restored from a blackout within 30 min (ships built after 1 July 2002).',
    status: 'unchanged',
    source: DMA
  },
  {
    id: 'generating-sets',
    rule: 'Main generating sets',
    requirement: 'Two or more main generating sets. The diesel generators stay, so this is unaffected.',
    status: 'unchanged',
    source: DMA
  }
];

export interface Emergency {
  /** The endurance the group wants on diesel alone. */
  target_h: number;
  /** Hours of diesel-only sailing on the fuel tank; null while the tank volume is unknown. */
  endurance_h: number | null;
  dieselPerHour_L: number;
  /** The endurance rests on a known tank volume. */
  verified: boolean;
  /** Crossings outside the timetable the battery could make at the lowest point of the day. */
  unscheduledAtLowest: number;
  /** The same, after the last arrival of the day. */
  unscheduledAfterLast: number;
  notes: string[];
}

export function emergency(p: Params, day: DayResult): Emergency {
  const { energy_kWh, time_min } = day.crossing;
  const avgPower_kW = time_min > 0 ? (energy_kWh * 60) / time_min : 0;
  const dieselPerHour_L = avgPower_kW * p.litresPerKWh;
  const endurance_h = p.fuelTank_L !== null && dieselPerHour_L > 0 ? p.fuelTank_L / dieselPerHour_L : null;
  const spare = (soc_kWh: number) => (energy_kWh > 0 ? Math.max(0, Math.floor((soc_kWh - day.limits.min) / energy_kWh)) : 0);
  return {
    target_h: p.emergencyTarget_h,
    endurance_h,
    dieselPerHour_L,
    verified: endurance_h !== null,
    unscheduledAtLowest: spare(day.totals.minArrivalThyboron_kWh),
    unscheduledAfterLast: spare(day.totals.endSoc_kWh),
    notes: [
      'Group target: no legal source found; Lemvig Q&A says no requirement',
      'Generator per Drive spec: Scania DI13 071M, 368 kW; ferry manager said 5-cylinder Scania (verify)'
    ]
  };
}
