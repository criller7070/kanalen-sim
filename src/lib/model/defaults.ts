/**
 * SINGLE SOURCE OF TRUTH for every number in the Kanalen simulator (spec of 11 Nov 2026).
 *
 * Change a number here and the sheets and the tests follow. Every value carries a comment naming its
 * source (the full list, with links, is in docs/sources.md):
 *
 *   [tek]      Drive: "Teknisk information til prototype" (the group's technical notes)
 *   [spec]     Drive: "Kanalan teknisk specifikation"
 *   [lemvig]   Lemvig Kommune Q&A (ferry manager), 3 Nov 2026
 *   [dma]      DMA certificate of alternative design, 2018 (today's battery)
 *   [ga]       As-built general arrangement rev F (OSK-ShipTech 2018)
 *   [tt]       thyboronagger.dk timetable (via the v2 brief)
 *   [onboard]  Onboard data 28 Oct 2026 via the v2 brief: BlueFlow log, Emerson screens, daily log
 *   [v2]       The v2 brief and the group's spreadsheet ("Chosen solution", "Business case")
 *   [corvus]   Corvus Energy's product page for the Dolphin NxtGen ESS (Power), read 25 Nov 2026:
 *              corvusenergy.com/products/corvus-dolphin-nxtgen-ess-power#specs
 *   [shift]    Shift Clean Energy (formerly PBES) corporate overview, read by the group
 *   [zinus]    Zinus ZPP800 product sheet
 *   [zinus-quote] Zinus's price quote to the group for the ZPP500MCS
 *   [noe]      NOE Net A/S, the grid company at Thyborøn (noe.dk/prisblad): "Tilslutningsbidrag forbrug" and
 *              "Prisblad", both from 1 Jan 2026. (v2 had N1's prices; N1 is not the grid company here.)
 *   [ens]      Energistyrelsen: "Obligatoriske standardforudsætninger pr. 2. marts 2026" and
 *              "El-emissionsfaktoren (2025-2035)", 24 Sep 2025
 *   [nationalbanken] Danmarks Nationalbank: the krone's central rate to the euro
 *   [osm]      OpenStreetMap way 27832399 "Thyborøn-Agger Færgefart"
 *   ASSUMPTION = our estimate, to be confirmed (the comment says with whom)
 *   UNKNOWN    = not yet obtained; the value is null and the UI shows "Unknown"
 *
 * Units: kn, m, min, kW, kWh, V, A, t, kr (mio. kr where the name ends in _mkr). All prices ex VAT.
 */

/** 1 knot in m/s (1852 m per hour). */
export const KN_TO_MS = 1852 / 3600;

/** 1 nautical mile in metres. */
export const NM_M = 1852;

export type QuayId = 'thyboron' | 'agger';

export type WeatherId = 'calm' | 'normal' | 'windy';

export type ModuleTypeId = 'corvus-dolphin-power' | 'pbes-power65';

export type DayTypeId =
  | 'winter-weekday'
  | 'winter-sat'
  | 'winter-sun'
  | 'summer-weekday'
  | 'summer-sat'
  | 'summer-sun'
  | 'dec-24-31'
  | 'non-stop';

export type ScenarioId = 'today' | 'solution';

/**
 * Every input of the model. One flat object, so a scenario fits in a URL.
 * `batteryCapacity_kWh` and `maxC` are derived from the modules (set them with `withModules`), and
 * `refPower_kW` from the weather (set it with `withWeather`).
 */
export interface Params {
  // 1. Sailing
  routeDistance_m: number;
  cruiseSpeed_kn: number;
  manoeuvreTime_min: number;
  manoeuvreEnergy_kWh: number;
  weather: WeatherId;
  refPower_kW: number;
  refSpeed_kn: number;
  speedExponent: number;
  maxPropulsion_kW: number;
  hotelLoad_kW: number;

  // 2. Battery
  moduleType: ModuleTypeId;
  batteryModules: number;
  batteryCapacity_kWh: number;
  maxC: number;
  socMin_pct: number;
  socMax_pct: number;
  /** null until it has a source. */
  batteryLife_years: number | null;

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

  // 5. Economy. Every price is null until it has a source (CLAUDE.md rule 2).
  baselineDiesel_L: number;
  baselineEnergy_MWh: number;
  litresPerKWh: number;
  co2Diesel_kgPerL: number;
  co2Grid_kgPerKWh: number;
  eurToDkk: number;
  carsPerYear: number;
  batteryPrice_eurPerKWh: number | null;
  dieselPrice_krPerL: number | null;
  elPrice_krPerKWh: number | null;
  gensetMaint_krPerKWh: number | null;
  dcdc_kW: number | null;
  dcdc_eurPerKW: number | null;
  shipIntegration_mkr: number | null;
  receiver_mkr: number | null;
  connectorTower_mkr: number | null;
  powerCabinet_mkr: number | null;
  gridConnection_krPerMVA: number | null;
  gridConnection_MVA: number | null;
  transformer_mkr: number | null;
  cableLength_m: number | null;
  cable_krPerM: number | null;
  contingency_pct: number | null;
  grant_pct: number | null;
  gridPowerCharge_krPerKW: number | null;
  gridSubscription_kr: number | null;
  om_pct: number | null;
  interest_pct: number | null;
  loanYears: number | null;

  // 6. Weight & draught
  tpc_tPerCm: number;
  draught_m: number;
  maxDraught_m: number;
  maxAddedWeight_t: number;
  maxPayload_t: number;

  // 7. Emergency
  fuelTank_L: number | null;
  emergencyTarget_h: number;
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
  /** [spec] 2 × 374 kW Schottel SRP 150 azimuth drives, one at each end. */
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

/** [zinus-quote] Zinus ZPP500MCS semi-automatic connector tower (two MCS plugs). The price is Zinus's quote to the group. */
export const ZPP500MCS = {
  name: 'Zinus ZPP500MCS',
  dcMax_V: 1500,
  plugs: 2,
  plug_A: 1500,
  quote_mkr: 1.2
} as const;

/**
 * ASSUMPTION, the group's estimate: the ZPP800 costs about this many times the ZPP500MCS quote. Zinus does not publish
 * the ZPP800 price; confirm with Zinus.
 */
export const ZPP800_PRICE_VS_ZPP500MCS = 6;

// ---------------------------------------------------------------------------
// Weather: sets the propulsion power at the reference speed
// ---------------------------------------------------------------------------

export interface Weather {
  label: string;
  /** Energy per crossing at the reference speed (10.5 kn); `refPowerFor` turns it into a power. */
  crossing_kWh: number;
  source: string;
}

export const WEATHER: Record<WeatherId, Weather> = {
  /** [lemvig] The low end of the ferry manager's 40–60 kWh per trip. */
  calm: { label: 'Calm', crossing_kWh: 40, source: "Low end of the ferry manager's 40–60 kWh per trip (Lemvig Q&A, 3 Nov 2026)" },
  /** Calibrated: at 51.3 kWh Today's simulated year burns the estimated 168,000 l of diesel (`baselineDiesel_L`). */
  normal: { label: 'Normal', crossing_kWh: 51.3, source: "Calibrated so Today's simulated year = the estimated 168,000 l of diesel a year" },
  /** [tek] A windy crossing from the boat statistics: a deliberately conservative baseline. */
  windy: { label: 'Windy', crossing_kWh: 60, source: 'Windy crossing from the boat statistics: a conservative baseline' }
};

export const WEATHER_IDS = Object.keys(WEATHER) as WeatherId[];

// ---------------------------------------------------------------------------
// Battery modules
// ---------------------------------------------------------------------------

export interface ModuleType {
  name: string;
  kWh: number;
  /** Module mass. A battery weighs modules × this: the modular setup adds no installation factor (the group, 18 Nov 2026). */
  kg: number;
  /** Max continuous charge rate. */
  maxC: number;
  source: string;
}

export const MODULES: Record<ModuleTypeId, ModuleType> = {
  /**
   * [corvus] 6.56 kWh and 45.5 kg per module; "C-Rate - Continuous (Discharge / Charge): 1.4 CP / 1.4 CP", which
   * [tek] also gives. The C-rate is the battery's own rating, so it limits only the power into the battery
   * (charging.ts). An older datasheet, via the v2 brief, had 46.5 kg.
   */
  'corvus-dolphin-power': {
    name: 'Corvus Dolphin NxtGen Power',
    kWh: 6.56,
    kg: 45.5,
    maxC: 1.4,
    source: 'Corvus product page, Nov 2026 (kWh, kg, 1.4 C charge); also Drive "Teknisk information" (1.4 C)'
  },
  /** [dma] Today's 24 modules = 156 kWh; [shift] 93 kg per module. 1.5 C is an ASSUMPTION. */
  'pbes-power65': {
    name: 'PBES Power 65 (2018)',
    kWh: 6.5,
    kg: 93,
    maxC: 1.5,
    source: 'DMA certificate 2018 (24 modules, 156 kWh); Shift Clean Energy brochure, per the group (93 kg); 1.5 C assumed'
  }
};

/**
 * [corvus]+[ga] How the modules fill the two existing battery rooms: stacks of 16, so 96 modules =
 * 3 stacks per room.
 */
export const BATTERY_ROOMS = { rooms: 2, modulesPerStack: 16 } as const;

// ---------------------------------------------------------------------------
// The ranges of the controls
// ---------------------------------------------------------------------------

/** [tek] 80–120 Corvus modules. */
export const MODULE_RANGE = { min: 80, max: 120 } as const;
/** [tek] 100–1000 kW chargers. */
export const CHARGER_RANGE = { min: 100, max: 1000 } as const;
/** [tek] 2–10.5 kn. */
export const SPEED_RANGE = { min: 2, max: 10.5 } as const;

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
 * [tt] Thyborøn departures per day type, and [v2] the number of such days in a year (sums to 365).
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

/**
 * The five day types on the "Type of day" control. Saturday and Sunday use the winter timetable, the
 * common case (38 and 47 days against 13 each in summer). Dec 24/31 stays in the model for the year.
 */
export const UI_DAY_TYPES: { id: DayTypeId; label: string }[] = [
  { id: 'winter-weekday', label: 'Winter weekday' },
  { id: 'summer-weekday', label: 'Summer weekday' },
  { id: 'winter-sat', label: 'Saturday' },
  { id: 'winter-sun', label: 'Sunday' },
  { id: 'non-stop', label: 'Non-stop' }
];

/**
 * [onboard] The daily log behind today's yearly diesel and energy (`baselineDiesel_L`, `baselineEnergy_MWh`): this many
 * days of this period, scaled to 365 days. No full year has been logged, so every yearly diesel figure is an estimate.
 */
export const BASELINE_LOG = { days: 27, period: 'October 2026' } as const;

/**
 * [noe] NOE Net's prices for a business customer, ex VAT, from 1 Jan 2026, by the level it connects at. NOE decides the
 * level, and we don't know it yet, so none of these is used: they are here for when it is known. Connection fee from
 * "Tilslutningsbidrag forbrug"; yearly power charge ("Effektbetaling, forbruger") and subscription ("Forbrugsabonnement")
 * from "Prisblad pr. 1. januar 2026". B-lav has no power charge.
 */
export const NOE_2026 = {
  connection: { aLav_krPerMVA: 1_310_000, bHoej_krPerA: 1_340, bLav_krPerA: 1_390 },
  powerCharge_krPerKW: { aLav: 28.84, bHoej: 51.28 },
  subscription_kr: { aLav: 4_232, bHoej: 4_284, bLav: 587 }
} as const;

// ---------------------------------------------------------------------------
// Derived fields and their setters
// ---------------------------------------------------------------------------

type CrossingInputs = Pick<Params, 'routeDistance_m' | 'refSpeed_kn' | 'manoeuvreTime_min' | 'manoeuvreEnergy_kWh' | 'hotelLoad_kW'>;

/**
 * The propulsion power at the reference speed that makes one crossing at that speed use `crossing_kWh`:
 * (crossing_kWh − manoeuvre energy − hotel load × crossing time) ÷ cruise time.
 */
export function refPowerFor(p: CrossingInputs, crossing_kWh: number): number {
  const cruise_h = p.routeDistance_m / (p.refSpeed_kn * KN_TO_MS) / 3600;
  const crossing_h = cruise_h + p.manoeuvreTime_min / 60;
  return (crossing_kWh - p.manoeuvreEnergy_kWh - p.hotelLoad_kW * crossing_h) / cruise_h;
}

type ModuleFields = Pick<Params, 'moduleType' | 'batteryModules' | 'batteryCapacity_kWh' | 'maxC'>;

function moduleFields(modules: number, moduleType: ModuleTypeId): ModuleFields {
  const m = MODULES[moduleType];
  return { moduleType, batteryModules: modules, batteryCapacity_kWh: modules * m.kWh, maxC: m.maxC };
}

/** The battery as `modules` modules of `moduleType`: sets the capacity and the C-rate with it. */
export function withModules(p: Params, modules: number, moduleType: ModuleTypeId = p.moduleType): Params {
  return { ...p, ...moduleFields(modules, moduleType) };
}

/** The weather: sets the propulsion power at the reference speed with it. */
export function withWeather(p: Params, w: WeatherId): Params {
  return { ...p, weather: w, refPower_kW: refPowerFor(p, WEATHER[w].crossing_kWh) };
}

// ---------------------------------------------------------------------------
// Defaults = scenario B: 96 Corvus modules + one 1 MW charger at Thyborøn, windy, winter weekday
// ---------------------------------------------------------------------------

const BASE: Params = {
  // --- 1. Sailing ---
  /** [tek] 1.6 nm berth to berth (= 2963 m). */
  routeDistance_m: 1.6 * NM_M,
  /** [tek] Normal service speed; ≈ 12 min crossing, as [osm] lists and the group saw on board. */
  cruiseSpeed_kn: 10.5,
  /** [onboard] Leaving and approaching the berth, per crossing. */
  manoeuvreTime_min: 2.5,
  manoeuvreEnergy_kWh: 8,
  /** Set by `withWeather`. */
  weather: 'windy',
  /** Propulsion power at the reference speed; P(v) = refPower · (v / refSpeed)^exponent. Set by `withWeather`. */
  refPower_kW: 0,
  /** The speed the weather's kWh per crossing refer to. */
  refSpeed_kn: 10.5,
  /** Propeller law: power ∝ v³, so energy per distance ∝ v². */
  speedExponent: 3,
  /** [spec] 2 × 374 kW. */
  maxPropulsion_kW: SHIP.motors * SHIP.motor_kW,
  /** [onboard] Hotel load while sailing. */
  hotelLoad_kW: 25,

  // --- 2. Battery ---
  /** Set by `withModules`. */
  moduleType: 'corvus-dolphin-power',
  batteryModules: 0,
  batteryCapacity_kWh: 0,
  maxC: 0,
  /** [v2] The battery is used between 10 % and 90 %; below 10 % the diesel generators take over. */
  socMin_pct: 10,
  socMax_pct: 90,
  /** UNKNOWN: years before the battery is replaced. No source yet (Corvus). */
  batteryLife_years: null,

  // --- 3. Charging ---
  /** [zinus] Power into the ship from the 1 MW shore charger through the ZPP800. */
  charger_kW: 1000,
  /** Plug in at every Thyborøn stop. (Today: false – a manual cable, overnight only.) */
  daytimeCharging: true,
  /** [zinus] Connects in 20–45 s; 1 min per stop covers plugging in and unplugging. */
  plugTime_min: 1,
  /** ASSUMPTION – confirm with the operator. 60 kW drawn whenever docked, read by v2 from the daily log. */
  quayPower_kW: 60,
  /** [onboard] ≈ the ship's 790 V DC bus. */
  chargeVoltage_V: 800,
  /** [v2] Grid → battery. */
  chargeEfficiency: 0.92,

  // --- 4. Timetable ---
  /** The most common day: 186 a year. */
  dayType: 'winter-weekday',
  /** [tt] Agger departs 20 min after each Thyborøn departure. */
  aggerOffset_min: 20,
  /** ASSUMPTION: busy summer days sailed non-stop every 40 min (taken out of the summer weekdays). */
  nonStopDays: 20,

  // --- 5. Economy (yearly, ex VAT) ---
  /**
   * [onboard] What Today burns and uses in a year: the daily log's 27 days of October 2026 × 365/27 (`BASELINE_LOG`).
   * An ESTIMATE, not a measured year: one autumn month scaled up. Confirm with the operator's fuel use for a full year.
   */
  baselineDiesel_L: 168_000,
  baselineEnergy_MWh: 704,
  /** [onboard] Diesel per kWh from the generators. */
  litresPerKWh: 0.257,
  /** [ens] CO₂ from diesel: 0.267 kg per kWh × 9.87 kWh per litre (Energistyrelsen, standard assumptions of 2 Mar 2026). */
  co2Diesel_kgPerL: 0.267 * 9.87,
  /** [ens] CO₂e per kWh used from the grid: West Denmark (DK1), 2026, from Energistyrelsen's electricity emission factor. */
  co2Grid_kgPerKWh: 0.0693,
  /** [nationalbanken] The krone's central rate to the euro. */
  eurToDkk: 7.46038,
  /** [lemvig] Cars carried per year. */
  carsPerYear: 60_000,

  // Every price below is UNKNOWN until it has a source: null, and the UI shows "Unknown". The v2 spreadsheet's guesses
  // are not sources (the group, 18 Nov 2026); docs/decisions.md records what they were. Who can supply each one is in
  // assumptions.ts (`confirmWith`).
  /** UNKNOWN: the battery price per kWh (Corvus). */
  batteryPrice_eurPerKWh: null,
  /** UNKNOWN: the diesel price the operator actually pays. */
  dieselPrice_krPerL: null,
  /** UNKNOWN: electricity price per kWh, all-in (supplier, NOE's tariffs, taxes). */
  elPrice_krPerKWh: null,
  /** UNKNOWN: generator maintenance saved per kWh no longer made on diesel. */
  gensetMaint_krPerKWh: null,
  /** UNKNOWN: the onboard DC/DC converter, its size and its price per kW. */
  dcdc_kW: null,
  dcdc_eurPerKW: null,
  /** UNKNOWN: ship integration, yard and class. */
  shipIntegration_mkr: null,
  /** UNKNOWN: the onboard receiver for the connector (Zinus does not publish it). */
  receiver_mkr: null,
  /**
   * ASSUMPTION, the group's estimate: the ZPP800 connector tower at 6 × Zinus's quote for the ZPP500MCS (1.2 M kr) =
   * 7.2 M kr. The tower only connects the ship; the power comes from a cabinet behind it.
   */
  connectorTower_mkr: ZPP500MCS.quote_mkr * ZPP800_PRICE_VS_ZPP500MCS,
  /** UNKNOWN: the power cabinet behind the tower, such as the Alpitronic HYC1000 (Alpitronic does not publish it). */
  powerCabinet_mkr: null,
  /** UNKNOWN: the grid connection. NOE's price depends on the level and size it decides (`NOE_2026`). */
  gridConnection_krPerMVA: null,
  gridConnection_MVA: null,
  /** UNKNOWN: a transformer, if one is needed, and the cable to the tower. */
  transformer_mkr: null,
  cableLength_m: null,
  cable_krPerM: null,
  /** UNKNOWN: contingency on the investment, and any grant. */
  contingency_pct: null,
  grant_pct: null,
  /** UNKNOWN: NOE's yearly power charge per kW and subscription, which depend on the level (`NOE_2026`). */
  gridPowerCharge_krPerKW: null,
  gridSubscription_kr: null,
  /** UNKNOWN: yearly operation and maintenance, as a percentage of battery, charger and transformer. */
  om_pct: null,
  /** UNKNOWN: loan terms (Lemvig Kommune). */
  interest_pct: null,
  loanYears: null,

  // --- 6. Weight & draught ---
  /** [lemvig] Tonnes per cm immersion, from the operator (the Drive TPC sheet's 4.21 is not used). */
  tpc_tPerCm: 5,
  /** [spec] Draught today (the GA drawing says 2.10 m summer draught; the group chose the Drive figure). */
  draught_m: 2.2,
  /** [lemvig] The route allows at most 2.40 m. */
  maxDraught_m: 2.4,
  /** [lemvig] "Total abt 6000 kgs": 6 t of extra weight allowed. */
  maxAddedWeight_t: 6,
  /** [lemvig] About 160 t of payload. */
  maxPayload_t: 160,

  // --- 7. Emergency ---
  /** UNKNOWN: not yet obtained. */
  fuelTank_L: null,
  /** Group target: no legal source found; Lemvig Q&A says no requirement. */
  emergencyTarget_h: 8
};

export const DEFAULTS: Params = withWeather(withModules(BASE, 96, 'corvus-dolphin-power'), 'windy');

// ---------------------------------------------------------------------------
// Scenarios
// ---------------------------------------------------------------------------

export interface Scenario {
  id: ScenarioId;
  /** A scenario only sets the battery and the charging; sailing, timetable and prices stay as they are. */
  set: ModuleFields & Pick<Params, 'charger_kW' | 'daytimeCharging'>;
}

export const SCENARIOS: Record<ScenarioId, Scenario> = {
  /**
   * The ferry as it sails today: [dma] 24 PBES modules = 156 kWh, and a manual 45 kVA shore cable that
   * is connected overnight only, never during the day (45 kVA × 0.95 × 0.92 ≈ 39 kW into the ship).
   */
  today: {
    id: 'today',
    set: { ...moduleFields(24, 'pbes-power65'), charger_kW: 39, daytimeCharging: false }
  },
  /** Our solution: 96 Corvus modules (3 stacks per room) and a 1 MW charger at every Thyborøn stop. */
  solution: {
    id: 'solution',
    set: { ...moduleFields(96, 'corvus-dolphin-power'), charger_kW: 1000, daytimeCharging: true }
  }
};

/** Today's ferry – the baseline every scenario is compared with. */
export const TODAY = SCENARIOS.today.set;

/** The params with a scenario's battery and charging applied. */
export function applyScenario(p: Params, id: ScenarioId): Params {
  return { ...p, ...SCENARIOS[id].set };
}
