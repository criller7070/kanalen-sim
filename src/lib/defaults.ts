/**
 * Every default value in the simulator lives in this file.
 *
 * - `DEFAULTS`     – the starting value of every knob (what "Reset to defaults" restores).
 * - `CHEMISTRIES`  – battery presets; picking one in the UI copies its values into the knobs.
 * - `TIMETABLE`    – the real Thyborøn departures per day type and how many such days 2026 has.
 * - `TODAY`        – the ferry as it is today; the Economy tab compares every scenario with it.
 * - `PRESETS`      – the scenario buttons in the top bar.
 *
 * Slider ranges, labels and source notes are in `knobs.ts`.
 * Units: kn, m, min, kW, kWh, V, A, t, kr (and mio. kr where marked). 1 kn = 0.5144 m/s.
 */

export type ChemistryId = 'today' | 'nca-energy' | 'nca-power' | 'lfp' | 'lto';
export type DayTypeId =
  | 'winter-weekday'
  | 'winter-sat'
  | 'winter-sun'
  | 'summer-weekday'
  | 'summer-sat'
  | 'summer-sun'
  | 'xmas'
  | 'custom';
export type RealDayTypeId = Exclude<DayTypeId, 'custom'>;
export type QuayId = 'thyboron' | 'agger';
export type CurrentType = 'DC' | 'AC';

export interface Params {
  // 1. Sailing / power
  routeDistance_m: number;
  cruiseSpeed_kn: number;
  manoeuvreTime_min: number;
  manoeuvreEnergy_kWh: number;
  refPower_kW: number;
  refSpeed_kn: number;
  speedExponent: number;
  maxPropulsion_kW: number;
  current_kn: number;
  hotelLoad_kW: number;

  // 2. Battery
  chemistry: ChemistryId;
  batteryCapacity_kWh: number;
  kgPerKWh: number;
  maxC: number;
  eurPerKWh: number;
  socMin_pct: number;
  socMax_pct: number;

  // 3. Charging (per quay + shared electrical settings)
  thyboronOn: boolean;
  thyboron_kVA: number;
  aggerOn: boolean;
  agger_kVA: number;
  powerFactor: number;
  chargeEfficiency: number;
  connectionTime_s: number;
  currentType: CurrentType;
  voltage_V: number;
  ampsPerCable: number;
  dockPower_kW: number;

  // 4. Timetable & day simulation
  dayType: DayTypeId;
  customFirst: string;
  customLast: string;
  customHeadway_min: number;
  aggerOffset_min: number;
  slowWhenSlack: boolean;
  slowSpeed_kn: number;

  // 5. Economy
  sfc_gPerKWh: number;
  dieselDensity: number;
  dieselPrice_krPerL: number;
  dieselMaint_krPerKWh: number;
  elPrice_krPerKWh: number;
  co2Diesel_kgPerL: number;
  co2Grid_kgPerKWh: number;
  eurToDkk: number;
  inverter_eurPerKW: number;
  shipIntegration_mkr: number;
  charger_mkr: number;
  gridFee_krPerKW: number;
  cableLength_m: number;
  cable_krPerM: number;
  grant_pct: number;
  interest_pct: number;
  loanYears: number;
  batteryLifetime_years: number;

  // 6. Weight & draught
  installFactor: number;
  tpc_tPerCm: number;
  dwt_t: number;
  designDraught_m: number;
  carWeight_t: number;
  dieselRemoved_m3: number;
  ballastRemoved_t: number;
  generatorRemoved_t: number;
}

export interface Chemistry {
  id: ChemistryId;
  label: string;
  kgPerKWh: number;
  maxC: number;
  eurPerKWh: number;
  /** Rated cycles and the depth of discharge they are rated at, when the datasheet gives them. */
  cycleLife: { cycles: number; dod_pct: number } | null;
  note: string;
}

export const CHEMISTRIES: Record<ChemistryId, Chemistry> = {
  today: {
    id: 'today',
    label: "Today's 2017 system",
    kgPerKWh: 13,
    maxC: 2,
    eurPerKWh: 0,
    cycleLife: null,
    note: 'Installed 2017 (Danfoss 2019: 2 × 78 kWh). Max 2 C is an assumption. Price set to 0 because it is already paid for.'
  },
  'nca-energy': {
    id: 'nca-energy',
    label: 'NCA Energy (Corvus Dolphin NxtGen Energy)',
    kgPerKWh: 6.0,
    maxC: 0.5,
    eurPerKWh: 650,
    cycleLife: null,
    note: 'Corvus Dolphin NxtGen Energy datasheet: light, but max 0.5 C charging.'
  },
  'nca-power': {
    id: 'nca-power',
    label: 'NCA Power (Corvus Dolphin NxtGen Power)',
    kgPerKWh: 7.9,
    maxC: 1.5,
    eurPerKWh: 700,
    cycleLife: null,
    note: 'Corvus Dolphin NxtGen Power datasheet: 1.5 C charging suits short dock stops.'
  },
  lfp: {
    id: 'lfp',
    label: 'LFP (Corvus Blue Whale)',
    kgPerKWh: 8.2,
    maxC: 0.7,
    eurPerKWh: 650,
    cycleLife: null,
    note: 'Corvus Blue Whale datasheet: 0.7 C continuous (1 C for 20 min).'
  },
  lto: {
    id: 'lto',
    label: 'LTO Energy (Echandia)',
    kgPerKWh: 12.9,
    maxC: 3,
    eurPerKWh: 1000,
    cycleLife: { cycles: 50_000, dod_pct: 50 },
    note: 'Echandia datasheet: 50 000 cycles @ 50 % DoD. Heavy. Max 3 C is an assumption.'
  }
};

/** The ferry as it is today – used as the baseline in the Economy and Weight tabs. */
export const TODAY = {
  chemistry: 'today' as ChemistryId,
  batteryCapacity_kWh: 156,
  kgPerKWh: 13,
  maxC: 2,
  thyboron_kVA: 45,
  agger_kVA: 0
};

/** Zinus ZPP800 automatic plug-in connector (product sheet, Oct 2026). */
export const CONNECTOR = {
  name: 'Zinus ZPP800',
  dcContinuous_A: 5520,
  dcPeak_A: 8000,
  dcMax_V: 1500,
  acContinuousPerPhase_A: 2760,
  acMax_V: 1000,
  maxCables: 8
};

export const VOLTAGE_RANGE: Record<CurrentType, { min: number; max: number }> = {
  DC: { min: 400, max: 1500 },
  AC: { min: 400, max: 1000 }
};

/** A round trip counts as "slack" (hourly service) when the next Thyborøn departure is at least this far away. */
export const SLACK_HEADWAY_MIN = 50;

export interface DayType {
  id: RealDayTypeId;
  label: string;
  /** Thyborøn departures (HH:MM). Agger departs `aggerOffset_min` later. */
  departures: string[];
  daysPerYear: number;
}

/** thyboronagger.dk, read 7 Oct 2026. Winter = 1 Sep–31 May, summer = 1 Jun–31 Aug. Day counts are for 2026. */
export const TIMETABLE: Record<RealDayTypeId, DayType> = {
  'winter-weekday': {
    id: 'winter-weekday',
    label: 'Winter Mon–Fri',
    departures: ['06:00', '06:40', '07:20', '08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '15:40', '16:20', '17:00', '18:00'],
    daysPerYear: 186
  },
  'winter-sat': {
    id: 'winter-sat',
    label: 'Winter Sat',
    departures: ['07:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00'],
    daysPerYear: 38
  },
  'winter-sun': {
    id: 'winter-sun',
    label: 'Winter Sun/holiday',
    departures: ['09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00'],
    daysPerYear: 47
  },
  'summer-weekday': {
    id: 'summer-weekday',
    label: 'Summer Mon–Fri',
    departures: ['06:00', '06:40', '07:20', '08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '15:40', '16:20', '17:00', '18:00', '19:00', '20:00', '21:00'],
    daysPerYear: 66
  },
  'summer-sat': {
    id: 'summer-sat',
    label: 'Summer Sat',
    departures: ['07:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00', '20:00', '21:00'],
    daysPerYear: 13
  },
  'summer-sun': {
    id: 'summer-sun',
    label: 'Summer Sun/holiday',
    departures: ['09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00', '20:00', '21:00'],
    daysPerYear: 13
  },
  xmas: {
    id: 'xmas',
    label: 'Dec 24 & 31',
    departures: ['09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00'],
    daysPerYear: 2
  }
};

export const DEFAULTS: Params = {
  // 1. Sailing / power
  routeDistance_m: 2400,
  cruiseSpeed_kn: 8,
  manoeuvreTime_min: 2,
  manoeuvreEnergy_kWh: 12,
  refPower_kW: 446,
  refSpeed_kn: 8,
  speedExponent: 3,
  maxPropulsion_kW: 748,
  current_kn: 0,
  hotelLoad_kW: 30,

  // 2. Battery
  chemistry: TODAY.chemistry,
  batteryCapacity_kWh: TODAY.batteryCapacity_kWh,
  kgPerKWh: CHEMISTRIES.today.kgPerKWh,
  maxC: CHEMISTRIES.today.maxC,
  eurPerKWh: CHEMISTRIES.today.eurPerKWh,
  socMin_pct: 10,
  socMax_pct: 90,

  // 3. Charging
  thyboronOn: true,
  thyboron_kVA: TODAY.thyboron_kVA,
  aggerOn: false,
  agger_kVA: TODAY.agger_kVA,
  powerFactor: 0.95,
  chargeEfficiency: 0.92,
  connectionTime_s: 30,
  currentType: 'DC',
  voltage_V: 1000,
  ampsPerCable: 690,
  dockPower_kW: 40,

  // 4. Timetable & day simulation
  dayType: 'winter-weekday',
  customFirst: '06:00',
  customLast: '18:00',
  customHeadway_min: 60,
  aggerOffset_min: 20,
  slowWhenSlack: false,
  slowSpeed_kn: 7,

  // 5. Economy
  sfc_gPerKWh: 220,
  dieselDensity: 0.85,
  dieselPrice_krPerL: 8,
  dieselMaint_krPerKWh: 0.2,
  elPrice_krPerKWh: 1.4,
  co2Diesel_kgPerL: 2.68,
  co2Grid_kgPerKWh: 0.1,
  eurToDkk: 7.46,
  inverter_eurPerKW: 105,
  shipIntegration_mkr: 5,
  charger_mkr: 5,
  gridFee_krPerKW: 2144,
  cableLength_m: 500,
  cable_krPerM: 450,
  grant_pct: 25,
  interest_pct: 3,
  loanYears: 15,
  batteryLifetime_years: 10,

  // 6. Weight & draught
  installFactor: 1.4,
  tpc_tPerCm: 4.2,
  dwt_t: 150,
  designDraught_m: 2.2,
  carWeight_t: 1.5,
  dieselRemoved_m3: 0,
  ballastRemoved_t: 0,
  generatorRemoved_t: 0
};

/** Yearly context figures for Lemvig (shown next to the annual net cost). */
export const BUDGET_CONTEXT = {
  maintenance_kr: 1_500_000,
  dredging_kr: 1_000_000,
  budget_kr: 13_900_000
};

export interface Preset {
  id: string;
  label: string;
  description: string;
  set: Partial<Params>;
}

const recommended: Partial<Params> = {
  chemistry: 'nca-power',
  batteryCapacity_kWh: 500,
  thyboronOn: true,
  thyboron_kVA: 750,
  aggerOn: true,
  agger_kVA: 750,
  cruiseSpeed_kn: 8,
  slowWhenSlack: false
};

/** Presets change only the keys they list (plus the chemistry's own values); all other knobs stay as they are. */
export const PRESETS: Preset[] = [
  {
    id: 'today',
    label: 'Today',
    description: "156 kWh 2017 battery, 45 kVA shore connection at Thyborøn, nothing at Agger, 8 kn.",
    set: {
      chemistry: 'today',
      batteryCapacity_kWh: 156,
      thyboronOn: true,
      thyboron_kVA: 45,
      aggerOn: false,
      agger_kVA: 0,
      cruiseSpeed_kn: 8,
      slowWhenSlack: false
    }
  },
  {
    id: 'recommended',
    label: 'Recommended',
    description: '500 kWh NCA Power (switch to LFP on the Battery tab if preferred), 750 kVA chargers at both quays, 8 kn.',
    set: recommended
  },
  {
    id: 'thyboron-only',
    label: 'Thyborøn only',
    description: '1000 kWh NCA Power, 750 kVA charger at Thyborøn only, 8 kn.',
    set: {
      chemistry: 'nca-power',
      batteryCapacity_kWh: 1000,
      thyboronOn: true,
      thyboron_kVA: 750,
      aggerOn: false,
      agger_kVA: 0,
      cruiseSpeed_kn: 8,
      slowWhenSlack: false
    }
  },
  {
    id: 'slow-slack',
    label: 'Slow when slack',
    description: 'Recommended, but sailing at 7 kn in hourly service (8 kn in the 40-minute peaks).',
    set: { ...recommended, slowWhenSlack: true, slowSpeed_kn: 7 }
  }
];

/** The values a chemistry preset copies into the knobs. */
export function chemistryValues(id: ChemistryId): Pick<Params, 'chemistry' | 'kgPerKWh' | 'maxC' | 'eurPerKWh'> {
  const c = CHEMISTRIES[id];
  return { chemistry: id, kgPerKWh: c.kgPerKWh, maxC: c.maxC, eurPerKWh: c.eurPerKWh };
}

/** The current knobs with a preset's overrides applied, including its chemistry's values. */
export function applyPreset(current: Params, preset: Preset): Params {
  const next = { ...current, ...preset.set };
  if (preset.set.chemistry) Object.assign(next, chemistryValues(preset.set.chemistry));
  return next;
}
