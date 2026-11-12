/**
 * SINGLE SOURCE OF TRUTH for every number in "Kanalen – a day on battery" (v2, 11 Nov 2026).
 *
 * Change a number here and the presentation, the live demo, the expert page and the tests all follow.
 * Every value carries a comment naming its source. Sources:
 *
 *   [onboard]  Onboard data 28 Oct 2026: BlueFlow log, Emerson screens, daily log
 *   [lemvig]   Lemvig Kommune Q&A, 3 Nov 2026
 *   [ga]       As-built general arrangement rev F (OSK-ShipTech 2018)
 *   [tt]       thyboronagger.dk timetable
 *   [corvus]   Corvus Energy datasheets 2025–26
 *   [zinus]    Zinus ZPP800 product sheet (Oct 2026)
 *   [n1]       N1 prices 2026
 *   [danfoss]  Danfoss case study 2019
 *   [sheet]    The group's spreadsheet ("Chosen solution" and "Business case" sheets)
 *   ASSUMPTION = our estimate, to be confirmed with Lemvig / the operator
 *
 * Units: kn, m, min, kW, kWh, V, A, t, kr (mio. kr where the name ends in _mkr). All prices ex VAT.
 */

/** 1 knot in m/s (1852 m per hour). */
export const KN_TO_MS = 1852 / 3600;

export type QuayId = 'thyboron' | 'agger';

export type BatteryPresetId = 'today-pbes' | 'dolphin-power' | 'bluewhale-power' | 'bluewhale-energy' | 'dolphin-energy';

export type DayTypeId =
  | 'winter-weekday'
  | 'winter-sat'
  | 'winter-sun'
  | 'summer-weekday'
  | 'summer-sat'
  | 'summer-sun'
  | 'dec-24-31'
  | 'non-stop';

export type ScenarioId = 'today' | 'solution-630' | 'solution-840';

/** Every knob of the model. One flat object, so a scenario fits in a URL. */
export interface Params {
  // 1. Sailing
  routeDistance_m: number;
  cruiseSpeed_kn: number;
  manoeuvreTime_min: number;
  manoeuvreEnergy_kWh: number;
  refPower_kW: number;
  refSpeed_kn: number;
  speedExponent: number;
  maxPropulsion_kW: number;
  hotelLoad_kW: number;

  // 2. Battery
  batteryPreset: BatteryPresetId;
  batteryCapacity_kWh: number;
  kgPerKWh: number;
  maxC: number;
  eurPerKWh: number;
  socMin_pct: number;
  socMax_pct: number;
  batteryLife_years: number;

  // 3. Charging (Thyborøn only – there is no charger at Agger)
  charger_kW: number;
  daytimeCharging: boolean;
  plugTime_min: number;
  quayPower_kW: number;
  chargeVoltage_V: number;
  chargeEfficiency: number;

  // 4. Timetable
  dayType: DayTypeId;
  aggerOffset_min: number;
  nonStopDays: number;

  // 5. Economy
  baselineDiesel_L: number;
  baselineEnergy_MWh: number;
  litresPerKWh: number;
  dieselPrice_krPerL: number;
  elPrice_krPerKWh: number;
  gensetMaint_krPerKWh: number;
  co2Diesel_kgPerL: number;
  co2Grid_kgPerKWh: number;
  eurToDkk: number;
  dcdc_kW: number;
  dcdc_eurPerKW: number;
  shipIntegration_mkr: number;
  receiver_mkr: number;
  shoreCharger_mkr: number;
  gridConnection_krPerMVA: number;
  gridConnection_MVA: number;
  transformer_mkr: number;
  cableLength_m: number;
  cable_krPerM: number;
  contingency_pct: number;
  grant_pct: number;
  gridPowerCharge_krPerKW: number;
  gridSubscription_kr: number;
  om_pct: number;
  interest_pct: number;
  loanYears: number;
  carsPerYear: number;

  // 6. Weight & draught
  installFactor: number;
  tpc_tPerCm: number;
  summerDraught_m: number;
  maxDraught_m: number;
  maxPayload_t: number;
}

// ---------------------------------------------------------------------------
// The ship, the route and the connector (fixed facts, used for drawing and for limits)
// ---------------------------------------------------------------------------

export const SHIP = {
  name: 'M/F Kanalen',
  /** [ga] Length over all and beam. Double-ended: it never turns around. */
  length_m: 45.9,
  beam_m: 11.5,
  /** [ga] Frame numbering runs 0–72; the two battery rooms sit in the two engine rooms. */
  frames: 72,
  batteryRooms: [
    { fromFrame: 22, toFrame: 24.5 },
    { fromFrame: 47.5, toFrame: 50 }
  ],
  /** [danfoss] 2 × 374 kW Danfoss propulsion motors, one azimuth propeller at each end. */
  motors: 2,
  motor_kW: 374,
  /** [onboard] Ship DC bus, Emerson screens. */
  dcBus_V: 790,
  /** [lemvig] Trim water is kept constant (only shifted between tanks) – never a weight saving. */
  trimWater_t: 56
} as const;

export const ROUTE = {
  /** Straight line between the berths; the sailed route is longer (see routeDistance_m). */
  straightLine_m: 2360
} as const;

/** [zinus] Zinus ZPP800 automatic plug-in connector. */
export const ZPP800 = {
  name: 'Zinus ZPP800',
  dcMax_V: 1500,
  dcContinuous_A: 5520,
  /** Connects in 20–45 s. */
  connectMin_s: 20,
  connectMax_s: 45
} as const;

// ---------------------------------------------------------------------------
// Battery presets
// ---------------------------------------------------------------------------

export interface BatteryPreset {
  id: BatteryPresetId;
  name: string;
  chemistry: 'NMC' | 'NCA' | 'LFP';
  /** System weight per kWh, before the installation factor. */
  kgPerKWh: number;
  /** Max continuous charge rate. */
  maxC: number;
  cooling: 'liquid' | 'liquid/air';
  /** Installed price; 0 = already paid for. */
  eurPerKWh: number;
  /** Module data from the datasheet, where given. */
  module_kWh?: number;
  module_mm?: readonly [number, number, number];
  module_kg?: number;
}

export const BATTERY_PRESETS: Record<BatteryPresetId, BatteryPreset> = {
  /** [danfoss] Installed 2018: 2 × 78 kWh = 156 kWh. 1.5 C is an ASSUMPTION. */
  'today-pbes': { id: 'today-pbes', name: 'PBES Power 65 (2018)', chemistry: 'NMC', kgPerKWh: 13, maxC: 1.5, cooling: 'liquid', eurPerKWh: 0 },
  /** [corvus] THE CHOSEN BATTERY. Module 6.56 kWh, 660 × 500 × 100 mm, 46.5 kg. */
  'dolphin-power': {
    id: 'dolphin-power',
    name: 'Corvus Dolphin NxtGen Power',
    chemistry: 'NCA',
    kgPerKWh: 7.87,
    maxC: 1.5,
    cooling: 'liquid',
    eurPerKWh: 700,
    module_kWh: 6.56,
    module_mm: [660, 500, 100],
    module_kg: 46.5
  },
  /** [corvus] 2 C for 20 min. New product, type approval in progress. Price is an ASSUMPTION. */
  'bluewhale-power': {
    id: 'bluewhale-power',
    name: 'Corvus Blue Whale NxtGen Power',
    chemistry: 'LFP',
    kgPerKWh: 7.0,
    maxC: 2,
    cooling: 'liquid',
    eurPerKWh: 700,
    module_kWh: 13.36,
    module_mm: [770, 540, 150]
  },
  /** [corvus] 0.9 C with liquid cooling. */
  'bluewhale-energy': {
    id: 'bluewhale-energy',
    name: 'Corvus Blue Whale NxtGen Energy',
    chemistry: 'LFP',
    kgPerKWh: 7.7,
    maxC: 0.9,
    cooling: 'liquid/air',
    eurPerKWh: 650,
    module_kWh: 24.12,
    module_kg: 185
  },
  /** [corvus] Light, but 0.5 C is too slow for short stops. */
  'dolphin-energy': { id: 'dolphin-energy', name: 'Corvus Dolphin NxtGen Energy', chemistry: 'NCA', kgPerKWh: 6.0, maxC: 0.5, cooling: 'liquid', eurPerKWh: 650 }
};

/**
 * How the chosen battery fills the two existing battery rooms:
 * 3 stacks × 16 modules × 6.56 kWh × 2 rooms = 630 kWh (4 stacks per room = 840 kWh, which needs the
 * switchgear moved to the engine room). [corvus] + [ga]
 */
export const BATTERY_ROOMS = { rooms: 2, modulesPerStack: 16 } as const;

/** The values a battery preset copies into the knobs. */
export function batteryPresetValues(id: BatteryPresetId): Pick<Params, 'batteryPreset' | 'kgPerKWh' | 'maxC' | 'eurPerKWh'> {
  const b = BATTERY_PRESETS[id];
  return { batteryPreset: id, kgPerKWh: b.kgPerKWh, maxC: b.maxC, eurPerKWh: b.eurPerKWh };
}

// ---------------------------------------------------------------------------
// Timetable
// ---------------------------------------------------------------------------

export interface DayType {
  id: DayTypeId;
  /** Decides when it gets dark in the animation. */
  season: 'winter' | 'summer';
  /** Thyborøn departures (HH:MM). Agger departs `aggerOffset_min` later. */
  departures: string[];
  /** Days of this type in a year (before the non-stop days are taken out of the summer weekdays). */
  daysPerYear: number;
}

/** "06:00", "06:40", … up to and including `last`. */
function every(first: string, last: string, headway_min: number): string[] {
  const toMin = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
  const out: string[] = [];
  for (let t = toMin(first); t <= toMin(last); t += headway_min)
    out.push(`${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`);
  return out;
}

/**
 * [tt] Thyborøn departures per day type, and [sheet] the number of such days in a year (sums to 365).
 * "Non-stop" = the ferry shuttles every 40 min all day (busy summer days); its days are taken out of
 * the summer weekdays – see `nonStopDays`.
 */
export const TIMETABLE: Record<DayTypeId, DayType> = {
  'winter-weekday': {
    id: 'winter-weekday',
    season: 'winter',
    departures: ['06:00', '06:40', '07:20', '08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '15:40', '16:20', '17:00', '18:00'],
    daysPerYear: 186
  },
  'winter-sat': {
    id: 'winter-sat',
    season: 'winter',
    departures: ['07:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00'],
    daysPerYear: 38
  },
  'winter-sun': {
    id: 'winter-sun',
    season: 'winter',
    departures: ['09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00'],
    daysPerYear: 47
  },
  'summer-weekday': {
    id: 'summer-weekday',
    season: 'summer',
    departures: ['06:00', '06:40', '07:20', '08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '15:40', '16:20', '17:00', '18:00', '19:00', '20:00', '21:00'],
    daysPerYear: 66
  },
  'summer-sat': {
    id: 'summer-sat',
    season: 'summer',
    departures: ['07:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00', '20:00', '21:00'],
    daysPerYear: 13
  },
  'summer-sun': {
    id: 'summer-sun',
    season: 'summer',
    departures: ['09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00', '20:00', '21:00'],
    daysPerYear: 13
  },
  'dec-24-31': {
    id: 'dec-24-31',
    season: 'winter',
    departures: ['09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00'],
    daysPerYear: 2
  },
  'non-stop': {
    id: 'non-stop',
    season: 'summer',
    departures: every('06:00', '20:40', 40),
    daysPerYear: 0
  }
};

export const DAY_TYPES = Object.keys(TIMETABLE) as DayTypeId[];

// ---------------------------------------------------------------------------
// Defaults = the chosen solution: 630 kWh Corvus Dolphin NxtGen Power + one ZPP800 at Thyborøn
// ---------------------------------------------------------------------------

export const DEFAULTS: Params = {
  // --- 1. Sailing: calibrated to the onboard measurements of 28 Oct 2026 ---
  /** [onboard] BlueFlow log: 1.51–1.53 nm berth to berth. */
  routeDistance_m: 2815,
  /** [onboard] Normal service speed. */
  cruiseSpeed_kn: 7,
  /** [onboard] Leaving and approaching the berth, per crossing. */
  manoeuvreTime_min: 2.5,
  manoeuvreEnergy_kWh: 8,
  /** [onboard] Propulsion power at the reference speed; P(v) = refPower · (v / refSpeed)^exponent. */
  refPower_kW: 187,
  refSpeed_kn: 7,
  /** Propeller law: power ∝ v³, so energy per distance ∝ v². */
  speedExponent: 3,
  /** [danfoss] 2 × 374 kW. */
  maxPropulsion_kW: SHIP.motors * SHIP.motor_kW,
  /** [onboard] Hotel load while sailing. */
  hotelLoad_kW: 25,
  // → 15.5 min and ≈ 55 kWh per crossing. [onboard] BlueFlow 42–54 kWh/trip; [lemvig] 40–60 kWh/trip;
  //   daily log ≈ 58 kWh per crossing including the time in port.

  // --- 2. Battery ---
  batteryPreset: 'dolphin-power',
  /** [corvus]+[ga] 3 stacks × 16 modules × 6.56 kWh × 2 rooms. */
  batteryCapacity_kWh: 630,
  kgPerKWh: BATTERY_PRESETS['dolphin-power'].kgPerKWh,
  maxC: BATTERY_PRESETS['dolphin-power'].maxC,
  eurPerKWh: BATTERY_PRESETS['dolphin-power'].eurPerKWh,
  /** [sheet] The battery is used between 10 % and 90 %; below 10 % the diesel generators take over. */
  socMin_pct: 10,
  socMax_pct: 90,
  /** [sheet] 12 years for 630 kWh, 14 years for 840 kWh (shallower cycles). */
  batteryLife_years: 12,

  // --- 3. Charging ---
  /** [zinus] Power into the ship from the 1 MW shore charger through the ZPP800. */
  charger_kW: 1000,
  /** Plug in at every Thyborøn stop. (Today: false – a manual cable, only overnight.) */
  daytimeCharging: true,
  /** [zinus] Connects in 20–45 s; 1 min per stop covers plugging in and unplugging. */
  plugTime_min: 1,
  /** [onboard] Drawn whenever docked: hotel load + propellers holding the ferry against the ramp (daily log). */
  quayPower_kW: 60,
  /** [onboard] ≈ the ship's 790 V DC bus. */
  chargeVoltage_V: 800,
  /** [sheet] Grid → battery. */
  chargeEfficiency: 0.92,

  // --- 4. Timetable ---
  dayType: 'summer-weekday',
  /** [tt] Agger departs 20 min after each Thyborøn departure. */
  aggerOffset_min: 20,
  /** ASSUMPTION: busy summer days sailed non-stop every 40 min (taken out of the summer weekdays). */
  nonStopDays: 20,

  // --- 5. Economy (yearly, ex VAT) ---
  /** [onboard] Daily log October 2026 × 365/27. */
  baselineDiesel_L: 168_000,
  baselineEnergy_MWh: 704,
  /** [onboard] Diesel per kWh from the generators. */
  litresPerKWh: 0.257,
  /** ASSUMPTION – ask the operator. */
  dieselPrice_krPerL: 8,
  /** [sheet] All-in electricity price. */
  elPrice_krPerKWh: 1.05,
  /** [sheet] Generator maintenance avoided per kWh no longer produced on diesel. */
  gensetMaint_krPerKWh: 0.2,
  co2Diesel_kgPerL: 2.68,
  co2Grid_kgPerKWh: 0.1,
  eurToDkk: 7.46,
  /** [sheet] Onboard DC/DC converter. */
  dcdc_kW: 1000,
  dcdc_eurPerKW: 105,
  /** [sheet] Ship integration, yard and class. */
  shipIntegration_mkr: 5.0,
  /** [sheet] Onboard receiver for the ZPP800. */
  receiver_mkr: 0.5,
  /** [sheet] ZPP800 tower + 1 MW shore charger. */
  shoreCharger_mkr: 5.0,
  /** [n1] Connection fee, level A-lav. */
  gridConnection_krPerMVA: 1_310_000,
  gridConnection_MVA: 1.05,
  /** [sheet] Own 10/0.4 kV transformer. */
  transformer_mkr: 0.6,
  cableLength_m: 500,
  cable_krPerM: 450,
  contingency_pct: 15,
  grant_pct: 25,
  /** [n1] Yearly power charge per kW + subscription. */
  gridPowerCharge_krPerKW: 24.46,
  gridSubscription_kr: 1_700,
  /** [sheet] Yearly O&M: 1 % of battery + tower/charger + transformer. */
  om_pct: 1,
  interest_pct: 3,
  loanYears: 15,
  /** [lemvig] Cars carried per year. */
  carsPerYear: 60_000,

  // --- 6. Weight & draught ---
  /** Racks, cooling, cabling and fire protection on top of the battery system weight. */
  installFactor: 1.4,
  /** [lemvig] Tonnes per cm immersion, from the operator. */
  tpc_tPerCm: 5,
  summerDraught_m: 2.1,
  /** [lemvig] The route allows at most 2.4 m. */
  maxDraught_m: 2.4,
  maxPayload_t: 160
};

// ---------------------------------------------------------------------------
// Scenarios
// ---------------------------------------------------------------------------

export interface Scenario {
  id: ScenarioId;
  /** A scenario only sets the battery and the charging; sailing, timetable and prices stay as they are. */
  set: Pick<Params, 'batteryPreset' | 'batteryCapacity_kWh' | 'kgPerKWh' | 'maxC' | 'eurPerKWh' | 'batteryLife_years' | 'charger_kW' | 'daytimeCharging'>;
}

export const SCENARIOS: Record<ScenarioId, Scenario> = {
  /**
   * The ferry as it sails today: 2 × 78 kWh from 2018 and a manual 45 kVA shore cable that is only
   * connected overnight (45 kVA × 0.95 × 0.92 = 39 kW into the ship). [danfoss] + [onboard]
   */
  today: {
    id: 'today',
    set: { ...batteryPresetValues('today-pbes'), batteryCapacity_kWh: 156, batteryLife_years: 12, charger_kW: 39, daytimeCharging: false }
  },
  /** Our solution: 3 stacks per room. */
  'solution-630': {
    id: 'solution-630',
    set: { ...batteryPresetValues('dolphin-power'), batteryCapacity_kWh: 630, batteryLife_years: 12, charger_kW: 1000, daytimeCharging: true }
  },
  /** Our solution with 4 stacks per room – needs the switchgear moved to the engine room. */
  'solution-840': {
    id: 'solution-840',
    set: { ...batteryPresetValues('dolphin-power'), batteryCapacity_kWh: 840, batteryLife_years: 14, charger_kW: 1000, daytimeCharging: true }
  }
};

export const SCENARIO_IDS = Object.keys(SCENARIOS) as ScenarioId[];

/** Today's ferry – the baseline every scenario is compared with. */
export const TODAY = SCENARIOS.today.set;

/** The knobs with a scenario's battery and charging applied. */
export function applyScenario(p: Params, id: ScenarioId): Params {
  return { ...p, ...SCENARIOS[id].set };
}

/** Which scenario the knobs currently match, or "custom". */
export function scenarioOf(p: Params): ScenarioId | 'custom' {
  for (const id of SCENARIO_IDS) {
    const set = SCENARIOS[id].set;
    if ((Object.keys(set) as (keyof typeof set)[]).every((k) => p[k] === set[k])) return id;
  }
  return 'custom';
}
