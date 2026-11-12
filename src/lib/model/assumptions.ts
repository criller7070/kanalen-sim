/**
 * The read-only list behind the Assumptions & sources sheet: every fixed value the UI shows, where it comes from
 * and how sure we are. Values are read from `defaults.ts`, so the list cannot drift from the model; only the
 * wording of the source lives here.
 */
import { DEFAULTS, MODULES, NM_M, SHIP, TIMETABLE, WEATHER, ZPP800, TODAY } from './defaults';

/** The sections of the sheet, in order. */
export const GROUPS = ['Sailing', 'Battery', 'Charging', "Timetable and today's fuel", 'Weight and draught', 'Economy, ex VAT', 'Emergency'] as const;
export type Group = (typeof GROUPS)[number];

export interface Assumption {
  /** The section of the sheet it is listed under. */
  group: Group;
  /** A `Params` key where the value is one, otherwise a short id. */
  key: string;
  label: string;
  /** Printed value with its unit. An unknown value reads "Unknown – …", never a number. */
  value: string;
  source: string;
  /**
   * measured: read from the ferry's own logs · source: a document or the group's decision ·
   * assumption: our estimate · unknown: not yet obtained.
   */
  status: 'measured' | 'source' | 'assumption' | 'unknown';
  /** Who can confirm or supply it (assumptions and unknowns). */
  confirmWith?: string;
}

const p = DEFAULTS;
/** 168000 → "168,000". */
const thousands = (x: number) => String(Math.round(x)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
/** 1.6000000000000001 → "1.6". */
const num = (x: number, digits = 2) => String(Number(x.toFixed(digits)));
const mkr = (x: number) => `${num(x, 1)} M kr`;

const TEK = 'Drive: Teknisk information til prototype';
const SPEC = 'Drive: Kanalan teknisk specifikation';
const LEMVIG = 'Lemvig Kommune Q&A, 3 Nov 2026 (ferry manager)';
const ONBOARD = 'Onboard visit 28 Oct 2026 (via the v2 brief)';
const V2 = "The group's v2 brief and spreadsheet";
const N1 = 'N1 prices 2026';

export const ASSUMPTIONS: Assumption[] = [
  // --- Sailing ---
  { group: 'Sailing', key: 'routeDistance_m', label: 'Route length, berth to berth', value: `${num(p.routeDistance_m / NM_M)} nm`, source: TEK, status: 'source' },
  {
    group: 'Sailing',
    key: 'cruiseSpeed_kn',
    label: 'Service speed',
    value: `${num(p.cruiseSpeed_kn)} kn (the control goes from 2 to 10.5 kn)`,
    source: `${TEK}; about 12 min per crossing, as seen on board`,
    status: 'source'
  },
  {
    group: 'Sailing',
    key: 'weather',
    label: 'Energy per crossing at 10.5 kn',
    value: `Calm ${WEATHER.calm.crossing_kWh} · Normal ${WEATHER.normal.crossing_kWh} · Windy ${WEATHER.windy.crossing_kWh} kWh`,
    source: `${WEATHER.calm.source}; ${WEATHER.normal.source}; ${WEATHER.windy.source}`,
    status: 'source'
  },
  {
    group: 'Sailing',
    key: 'speedExponent',
    label: 'Power against speed',
    value: `Propeller law: power grows with speed to the power of ${p.speedExponent}`,
    source: 'Standard approximation; 9 kn takes 0.63 of the power of 10.5 kn',
    status: 'assumption'
  },
  {
    group: 'Sailing',
    key: 'manoeuvre',
    label: 'Leaving and approaching the berth',
    value: `${num(p.manoeuvreTime_min, 1)} min and ${p.manoeuvreEnergy_kWh} kWh per crossing`,
    source: ONBOARD,
    status: 'measured'
  },
  { group: 'Sailing', key: 'hotelLoad_kW', label: 'Hotel load while sailing', value: `${p.hotelLoad_kW} kW`, source: ONBOARD, status: 'measured' },
  {
    group: 'Sailing',
    key: 'maxPropulsion_kW',
    label: 'Most the motors can give',
    value: `${p.maxPropulsion_kW} kW (${SHIP.motors} × ${SHIP.motor_kW} kW Schottel SRP 150)`,
    source: SPEC,
    status: 'source'
  },

  // --- Battery ---
  {
    group: 'Battery',
    key: 'modules',
    label: 'New battery modules',
    value: `80 to 120 × ${MODULES['corvus-dolphin-power'].kWh} kWh, ${MODULES['corvus-dolphin-power'].kg} kg each (Corvus Dolphin NxtGen Power)`,
    source: `${TEK}; Corvus datasheet`,
    status: 'source'
  },
  {
    group: 'Battery',
    key: 'todayBattery',
    label: "Today's battery",
    value: `${TODAY.batteryModules} modules, ${num(TODAY.batteryCapacity_kWh, 0)} kWh (2 × 78 kWh), ${MODULES['pbes-power65'].kg} kg per module`,
    source: 'DMA certificate of alternative design, 2018; Shift Clean Energy brochure (93 kg, read by the group)',
    status: 'source'
  },
  { group: 'Battery', key: 'maxC', label: 'Maximum charge rate, new battery', value: `${MODULES['corvus-dolphin-power'].maxC} C`, source: TEK, status: 'source' },
  {
    group: 'Battery',
    key: 'todayMaxC',
    label: "Maximum charge rate, today's battery",
    value: `${MODULES['pbes-power65'].maxC} C`,
    source: 'Assumed: no figure found',
    status: 'assumption',
    confirmWith: 'Shift Clean Energy'
  },
  { group: 'Battery', key: 'socMin_pct', label: 'Lowest charge used', value: `${p.socMin_pct} % (below it the diesel generators take over)`, source: `${V2}: 10–90 % usable window`, status: 'source' },
  { group: 'Battery', key: 'socMax_pct', label: 'Highest charge used', value: `${p.socMax_pct} %`, source: `${V2}: 10–90 % usable window`, status: 'source' },
  {
    group: 'Battery',
    key: 'batteryLife_years',
    label: 'Battery life before replacement',
    value: `${p.batteryLife_years} years`,
    source: V2,
    status: 'assumption',
    confirmWith: 'the battery supplier'
  },

  // --- Charging ---
  {
    group: 'Charging',
    key: 'charger_kW',
    label: 'Charger at Thyborøn',
    value: `100 to 1000 kW, at every Thyborøn stop (default ${p.charger_kW} kW). No charger at Agger`,
    source: `${TEK}; Zinus ZPP800 connector, Alpitronic HYC1000 power cabinet`,
    status: 'source'
  },
  {
    group: 'Charging',
    key: 'plugTime_min',
    label: 'Plug-in time per stop',
    value: `${p.plugTime_min} min, connecting and disconnecting`,
    source: `Zinus ZPP800 connects in ${ZPP800.connectMin_s}–${ZPP800.connectMax_s} s`,
    status: 'source'
  },
  {
    group: 'Charging',
    key: 'quayPower_kW',
    label: 'Power drawn while docked',
    value: `${p.quayPower_kW} kW`,
    source: `${V2}, read from a daily log`,
    status: 'assumption',
    confirmWith: 'the operator'
  },
  {
    group: 'Charging',
    key: 'chargeEfficiency',
    label: 'Grid to battery efficiency',
    value: `${num(p.chargeEfficiency * 100, 0)} %`,
    source: V2,
    status: 'assumption',
    confirmWith: 'the charger supplier'
  },
  { group: 'Charging', key: 'chargeVoltage_V', label: 'Charging voltage', value: `${p.chargeVoltage_V} V DC`, source: `${ONBOARD}: the ship's ${SHIP.dcBus_V} V DC bus`, status: 'measured' },
  {
    group: 'Charging',
    key: 'todayCable',
    label: "Today's shore cable",
    value: 'About 39 kW (45 kVA), connected overnight only, never by day',
    source: 'Confirmed by the group; 45 kVA × 0.95 × 0.92',
    status: 'source'
  },

  // --- Timetable and Today's fuel ---
  {
    group: "Timetable and today's fuel",
    key: 'timetable',
    label: 'Timetable',
    value: `Real timetable per day type; Agger departs ${p.aggerOffset_min} min after Thyborøn`,
    source: 'thyboronagger.dk (via the v2 brief)',
    status: 'source'
  },
  {
    group: "Timetable and today's fuel",
    key: 'daysPerYear',
    label: 'Days per year',
    value: `Winter weekday ${TIMETABLE['winter-weekday'].daysPerYear} · Saturday ${TIMETABLE['winter-sat'].daysPerYear} · Sunday ${TIMETABLE['winter-sun'].daysPerYear} in winter; summer weekdays ${TIMETABLE['summer-weekday'].daysPerYear}; 2 days of 24 and 31 Dec`,
    source: V2,
    status: 'source'
  },
  {
    group: "Timetable and today's fuel",
    key: 'nonStopDays',
    label: 'Non-stop days a year',
    value: `${p.nonStopDays}, taken out of the summer weekdays`,
    source: 'Assumed: busy summer days sailed every 40 min',
    status: 'assumption',
    confirmWith: 'the operator'
  },
  {
    group: "Timetable and today's fuel",
    key: 'baselineDiesel_L',
    label: 'Diesel and energy today',
    value: `${thousands(p.baselineDiesel_L)} l and ${thousands(p.baselineEnergy_MWh)} MWh a year`,
    source: `${ONBOARD}: daily log October 2026 × 365/27`,
    status: 'measured'
  },
  { group: "Timetable and today's fuel", key: 'litresPerKWh', label: 'Diesel per kWh from the generators', value: `${p.litresPerKWh} l/kWh`, source: ONBOARD, status: 'measured' },

  // --- Weight and draught ---
  {
    group: 'Weight and draught',
    key: 'installFactor',
    label: 'Installation factor on the module mass',
    value: `× ${p.installFactor} (racks, cooling, cabling, fire protection)`,
    source: 'Assumed',
    status: 'assumption',
    confirmWith: 'the yard or Corvus'
  },
  { group: 'Weight and draught', key: 'tpc_tPerCm', label: 'Tonnes per cm immersion', value: `${p.tpc_tPerCm} t/cm`, source: `${LEMVIG}, the operator's figure (the Drive TPC sheet's 4.21 t/cm is not used)`, status: 'source' },
  { group: 'Weight and draught', key: 'draught_m', label: 'Draught today', value: `${p.draught_m.toFixed(2)} m`, source: `${SPEC} (the general arrangement drawing says 2.10 m summer draught)`, status: 'source' },
  { group: 'Weight and draught', key: 'maxDraught_m', label: 'Maximum draught on the route', value: `${p.maxDraught_m.toFixed(2)} m`, source: LEMVIG, status: 'source' },
  { group: 'Weight and draught', key: 'maxAddedWeight_t', label: 'Extra weight allowed', value: `${p.maxAddedWeight_t} t`, source: `${LEMVIG}: "total abt 6000 kgs"`, status: 'source' },
  { group: 'Weight and draught', key: 'maxPayload_t', label: 'Payload', value: `About ${p.maxPayload_t} t`, source: LEMVIG, status: 'source' },
  { group: 'Weight and draught', key: 'trimWater_t', label: 'Trim water', value: `About ${SHIP.trimWater_t} t, only shifted between tanks, never a saving`, source: LEMVIG, status: 'source' },

  // --- Economy (all ex VAT) ---
  { group: 'Economy, ex VAT', key: 'batteryPrice_eurPerKWh', label: 'Battery price', value: 'Unknown – not yet obtained', source: 'No quote yet', status: 'unknown', confirmWith: 'the battery supplier' },
  {
    group: 'Economy, ex VAT',
    key: 'dieselPrice_krPerL',
    label: 'Diesel price the operator pays',
    value: 'Unknown – not yet obtained',
    source: 'Ask the operator',
    status: 'unknown',
    confirmWith: 'the operator'
  },
  { group: 'Economy, ex VAT', key: 'shipIntegration_mkr', label: 'Ship integration, yard and class', value: mkr(p.shipIntegration_mkr), source: V2, status: 'assumption', confirmWith: 'the yard' },
  { group: 'Economy, ex VAT', key: 'dcdc_eurPerKW', label: 'Onboard DC/DC converter', value: `€${p.dcdc_eurPerKW} per kW × ${p.dcdc_kW} kW`, source: V2, status: 'assumption', confirmWith: 'the charger supplier' },
  { group: 'Economy, ex VAT', key: 'receiver_mkr', label: 'Onboard receiver for the connector', value: mkr(p.receiver_mkr), source: V2, status: 'assumption', confirmWith: 'Zinus' },
  { group: 'Economy, ex VAT', key: 'shoreCharger_mkr', label: 'Connector tower and 1 MW shore charger', value: mkr(p.shoreCharger_mkr), source: `${V2}; the Zinus price is not published`, status: 'assumption', confirmWith: 'Zinus' },
  {
    group: 'Economy, ex VAT',
    key: 'gridConnection_krPerMVA',
    label: 'Grid connection',
    value: `${thousands(p.gridConnection_krPerMVA)} kr per MVA × ${p.gridConnection_MVA} MVA`,
    source: N1,
    status: 'source'
  },
  { group: 'Economy, ex VAT', key: 'transformer_mkr', label: 'Own transformer', value: mkr(p.transformer_mkr), source: V2, status: 'assumption', confirmWith: 'N1' },
  { group: 'Economy, ex VAT', key: 'cableLength_m', label: 'Cable from the grid to the tower', value: `${p.cableLength_m} m at ${p.cable_krPerM} kr per m`, source: V2, status: 'assumption', confirmWith: 'N1' },
  { group: 'Economy, ex VAT', key: 'contingency_pct', label: 'Contingency on the investment', value: `${p.contingency_pct} %`, source: V2, status: 'assumption' },
  { group: 'Economy, ex VAT', key: 'grant_pct', label: 'Expected grant', value: `${p.grant_pct} %`, source: V2, status: 'assumption', confirmWith: 'Lemvig Kommune' },
  { group: 'Economy, ex VAT', key: 'elPrice_krPerKWh', label: 'Electricity, all-in', value: `${p.elPrice_krPerKWh} kr/kWh`, source: V2, status: 'assumption', confirmWith: 'N1' },
  {
    group: 'Economy, ex VAT',
    key: 'gridPowerCharge_krPerKW',
    label: 'Grid power charge',
    value: `${p.gridPowerCharge_krPerKW} kr per kW a year + ${thousands(p.gridSubscription_kr)} kr subscription`,
    source: N1,
    status: 'source'
  },
  { group: 'Economy, ex VAT', key: 'gensetMaint_krPerKWh', label: 'Generator maintenance avoided', value: `${p.gensetMaint_krPerKWh} kr per kWh`, source: V2, status: 'assumption' },
  { group: 'Economy, ex VAT', key: 'om_pct', label: 'Yearly operation and maintenance', value: `${p.om_pct} % of battery, charger and transformer`, source: V2, status: 'assumption' },
  { group: 'Economy, ex VAT', key: 'interest_pct', label: 'Loan', value: `${p.interest_pct} % over ${p.loanYears} years`, source: V2, status: 'assumption', confirmWith: 'Lemvig Kommune' },
  { group: 'Economy, ex VAT', key: 'carsPerYear', label: 'Cars a year', value: thousands(p.carsPerYear), source: LEMVIG, status: 'source' },
  { group: 'Economy, ex VAT', key: 'co2Diesel_kgPerL', label: 'CO₂ factors', value: `${p.co2Diesel_kgPerL} kg per litre of diesel · ${p.co2Grid_kgPerKWh} kg per kWh from the grid`, source: V2, status: 'assumption' },
  { group: 'Economy, ex VAT', key: 'eurToDkk', label: 'Exchange rate', value: `1 € = ${p.eurToDkk} kr`, source: V2, status: 'source' },

  // --- Emergency ---
  {
    group: 'Emergency',
    key: 'fuelTank_L',
    label: 'Fuel tank volume',
    value: 'Unknown – not yet obtained',
    source: 'No figure found; the endurance reads "Not verified" until it is filled in',
    status: 'unknown',
    confirmWith: 'the operator'
  },
  {
    group: 'Emergency',
    key: 'emergencyTarget_h',
    label: 'Diesel-only endurance target',
    value: `${p.emergencyTarget_h} h`,
    source: 'Group target: no legal source found; Lemvig Q&A says no requirement',
    status: 'assumption',
    confirmWith: 'the group'
  },
  {
    group: 'Emergency',
    key: 'generator',
    label: 'Generator',
    value: 'Scania DI13 071M, 368 kW, 1,200 kg',
    source: `${SPEC}; the ferry manager said 5-cylinder Scania (verify)`,
    status: 'source'
  }
];

export interface Supplier {
  name: string;
  /** What the product is for; the Zinus towers are connectors, the power comes from a cabinet. */
  role: string;
  facts: string[];
  /** Printed price: never a number we invented. */
  price: string;
  source: string;
}

/** The charging equipment the group has looked at (spec §9). Read-only facts for the Economy and Assumptions sheets. */
export const SUPPLIERS: Supplier[] = [
  {
    name: ZPP800.name,
    role: 'Autonomous connector tower: connects the ship to the charger, does not supply the power',
    facts: [
      '9.5 m tower',
      `DC up to ${ZPP800.dcMax_V} V and ${ZPP800.dcContinuous_A} A continuous`,
      `Connects in ${ZPP800.connectMin_s}–${ZPP800.connectMax_s} s`,
      'Needs the SWC200 unit on board'
    ],
    price: 'Not published',
    source: 'Zinus ZPP800 product sheet'
  },
  {
    name: 'Zinus ZPP500MCS',
    role: 'Semi-automatic connector tower with two MCS plugs, does not supply the power',
    facts: ['1500 V', '2 × 1500 A'],
    price: "About 1.2 M kr (group's note)",
    source: "The group's note"
  },
  {
    name: 'Alpitronic HYC1000',
    role: 'Power cabinet: supplies the 1 MW that a Zinus tower connects to the ship',
    facts: ['1 MW', '150–1000 V DC'],
    price: 'Unknown – not yet obtained',
    source: 'Alpitronic datasheet, via the group'
  }
];

/** What each status badge reads on the sheet. */
export const STATUS_LABEL: Record<Assumption['status'], string> = {
  measured: 'Measured',
  source: 'Source',
  assumption: 'Assumption',
  unknown: 'Unknown'
};

export interface Formula {
  name: string;
  formula: string;
  /** Where in the spec and the code. */
  where: string;
}

/** The formulas behind the figures (spec §7.1, §7.3, §7.5), with the numbers read from `defaults.ts`. */
export const FORMULAS: Formula[] = [
  {
    name: 'Crossing time',
    formula: `distance ÷ speed + ${num(p.manoeuvreTime_min, 1)} min manoeuvring (${num(p.routeDistance_m / NM_M)} nm, 10.5 kn: 11.6 min)`,
    where: 'sailing.ts › crossing'
  },
  {
    name: 'Propulsion power',
    formula: `P(v) = P_ref × (v ÷ ${p.refSpeed_kn})³, capped at ${p.maxPropulsion_kW} kW; P_ref from the weather`,
    where: 'sailing.ts › propulsionPower_kW'
  },
  {
    name: 'Energy per crossing',
    formula: `E = P × cruise time + ${p.manoeuvreEnergy_kWh} kWh manoeuvring + ${p.hotelLoad_kW} kW hotel load × crossing time; energy per distance ∝ v²`,
    where: 'sailing.ts › crossing'
  },
  {
    name: 'Charging power',
    formula: `min(charger kW, ${MODULES['corvus-dolphin-power'].maxC} × capacity); ${p.quayPower_kW} kW of it serves the ship at the quay, the rest goes into the battery; the grid supplies ÷ ${p.chargeEfficiency}`,
    where: 'charging.ts › charging'
  },
  {
    name: 'Usable battery',
    formula: `${p.socMin_pct}–${p.socMax_pct} % of capacity; below ${p.socMin_pct} % the diesel generators take over`,
    where: 'day.ts › simulateDay'
  },
  {
    name: 'Share on battery',
    formula: '1 − diesel energy ÷ the day\'s energy; diesel saved a year = the measured baseline litres × the share of the year',
    where: 'day.ts, economy.ts'
  },
  {
    name: 'Added weight and draught',
    formula: `(new modules × ${MODULES['corvus-dolphin-power'].kg} kg − today's ${TODAY.batteryModules} × ${MODULES['pbes-power65'].kg} kg) × ${p.installFactor} installation factor; draught = ${p.draught_m.toFixed(2)} m + added tonnes ÷ ${p.tpc_tPerCm} t/cm`,
    where: 'weight.ts › weight'
  }
];

/** What the model does not do, so a reader knows how far to trust it. */
export const LIMITATIONS: string[] = [
  'Energy per crossing is one figure per weather; real crossings vary with wind, current and load.',
  `The ${p.quayPower_kW} kW drawn at the quay is an assumption from a daily log, held constant while docked.`,
  'Charging runs at constant power up to 90 %: no taper, no battery ageing, no cold or heat.',
  'The timetable is fixed. A late arrival delays the next departure and the ferry never catches up.',
  "Weight and draught are approximate: one installation factor and one tonnes-per-centimetre figure. This is not a naval-architecture assessment.",
  'The year is the day types weighted by their days; the non-stop days are an assumption.',
  'The economy is ex VAT and uses the group\'s v2 assumptions for everything but the measured diesel and energy baseline. The battery price and the diesel price are unknown.',
  "The depth along the route is the sea chart's elevation model, not a survey, and is not corrected for water level."
];

/** Printed on the Assumptions & sources sheet and on the Emergency sheet. */
export const NOT_REGULATORY = 'This is not a regulatory assessment.';
