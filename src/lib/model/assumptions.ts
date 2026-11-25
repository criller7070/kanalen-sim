/**
 * The read-only list behind the Assumptions & sources sheet: every fixed value the UI shows, where it comes from
 * and how sure we are. Values are read from the numbers in use (`defaults.ts`, with the group's sheet laid over them on
 * the site), so the list cannot drift from the model; only the wording of the source lives here.
 */
import { BASELINE_LOG, DEFAULTS, type Params, MODULES, NM_M, NOE_2026, SHIP, TIMETABLE, WEATHER, ZPP500MCS, ZPP800, ZPP800_PRICE_VS_ZPP500MCS, TODAY } from './defaults';
import type { SheetCode, Supplied, SuppliedMap } from './sheet';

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

/** 168000 → "168,000". */
const thousands = (x: number) => String(Math.round(x)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
/** 1.6000000000000001 → "1.6". */
const num = (x: number, digits = 2) => String(Number(x.toFixed(digits)));
const mkr = (x: number) => `${num(x, 1)} mio. kr`;

const TEK = 'Drive: Teknisk information til prototype';
const SPEC = 'Drive: Kanalan teknisk specifikation';
const LEMVIG = 'Lemvig Kommune Q&A, 3 Nov 2026 (ferry manager)';
const ONBOARD = 'Onboard visit 28 Oct 2026 (via the v2 brief)';
const V2 = "The group's v2 brief and spreadsheet";
const NOE = 'NOE Net, the grid company at Thyborøn: price sheets from 1 Jan 2026';
const ENS_STANDARD = 'Energistyrelsen: standard assumptions of 2 Mar 2026';
const ENS_EL = "Energistyrelsen's electricity emission factor 2025–2035 (24 Sep 2025)";
const ECONOMY = 'Economy, ex VAT';
const ZINUS_QUOTE = "Zinus's price quote to the group";
const TOWER_ESTIMATE = `Group estimate: ${ZPP800_PRICE_VS_ZPP500MCS} × Zinus's quote for the ZPP500MCS (${num(ZPP500MCS.quote_mkr, 1)} mio. kr); Zinus does not publish the ZPP800 price`;

/**
 * A price the business case needs. While it is null in defaults.ts it reads "Unknown – no source yet" and says who can
 * supply it; once it has a number, that number shows (and `source` must then name where it came from).
 */
function price(group: Group, key: string, label: string, values: (number | null)[], show: (v: number[]) => string, who: string, source: string): Assumption {
  return values.every((v) => v !== null)
    ? { group, key, label, value: show(values as number[]), source, status: 'source' }
    : { group, key, label, value: 'Unknown – no source yet', source, status: 'unknown', confirmWith: who };
}

/** The list for the numbers `p`, with the code's own sources. */
const listFor = (p: Params): Assumption[] => [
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
    source: `${TEK}; Corvus product page, Nov 2026`,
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
  { group: 'Battery', key: 'maxC', label: 'Maximum charge rate, new battery', value: `${MODULES['corvus-dolphin-power'].maxC} C into the battery`, source: `Corvus product page, Nov 2026 ("1.4 CP" charge); also ${TEK}`, status: 'source' },
  {
    group: 'Battery',
    key: 'todayMaxC',
    label: "Maximum charge rate, today's battery",
    value: `${MODULES['pbes-power65'].maxC} C`,
    source: 'Assumed: no figure found',
    status: 'assumption',
    confirmWith: 'Shift Clean Energy'
  },
  {
    group: 'Battery',
    key: 'socMin_pct',
    label: 'Lowest charge used',
    value: `${p.socMin_pct} % (below it the diesel generators take over)`,
    source: `${V2}: 10–90 % usable window`,
    status: 'assumption',
    confirmWith: 'Corvus'
  },
  { group: 'Battery', key: 'socMax_pct', label: 'Highest charge used', value: `${p.socMax_pct} %`, source: `${V2}: 10–90 % usable window`, status: 'assumption', confirmWith: 'Corvus' },
  price('Battery', 'batteryLife_years', 'Battery life before replacement', [p.batteryLife_years], ([v]) => `${v} years`, 'Corvus', 'No source yet'),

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
    source: `${ONBOARD}: daily log, ${BASELINE_LOG.days} days of ${BASELINE_LOG.period}, scaled to a year. Not a measured year`,
    status: 'assumption',
    confirmWith: 'the operator'
  },
  { group: "Timetable and today's fuel", key: 'litresPerKWh', label: 'Diesel per kWh from the generators', value: `${p.litresPerKWh} l/kWh`, source: ONBOARD, status: 'measured' },

  // --- Weight and draught ---
  { group: 'Weight and draught', key: 'tpc_tPerCm', label: 'Tonnes per cm immersion', value: `${p.tpc_tPerCm} t/cm`, source: `${LEMVIG}, the operator's figure (the Drive TPC sheet's 4.21 t/cm is not used)`, status: 'source' },
  { group: 'Weight and draught', key: 'draught_m', label: 'Draught today', value: `${p.draught_m.toFixed(2)} m`, source: `${SPEC} (the general arrangement drawing says 2.10 m summer draught)`, status: 'source' },
  { group: 'Weight and draught', key: 'maxDraught_m', label: 'Maximum draught on the route', value: `${p.maxDraught_m.toFixed(2)} m`, source: LEMVIG, status: 'source' },
  { group: 'Weight and draught', key: 'maxAddedWeight_t', label: 'Extra weight allowed', value: `${p.maxAddedWeight_t} t`, source: `${LEMVIG}: "total abt 6000 kgs"`, status: 'source' },
  { group: 'Weight and draught', key: 'maxPayload_t', label: 'Payload', value: `About ${p.maxPayload_t} t`, source: LEMVIG, status: 'source' },
  { group: 'Weight and draught', key: 'trimWater_t', label: 'Trim water', value: `About ${SHIP.trimWater_t} t, only shifted between tanks, never a saving`, source: LEMVIG, status: 'source' },

  // --- Economy (all ex VAT). A price is "Unknown" until it has a source (CLAUDE.md rule 2). ---
  { group: ECONOMY, key: 'carsPerYear', label: 'Cars a year', value: thousands(p.carsPerYear), source: LEMVIG, status: 'source' },
  {
    group: ECONOMY,
    key: 'co2Diesel_kgPerL',
    label: 'CO₂ factors',
    value: `${num(p.co2Diesel_kgPerL)} kg per litre of diesel · ${num(p.co2Grid_kgPerKWh * 1000, 1)} g per kWh from the grid (West Denmark, 2026)`,
    source: `${ENS_STANDARD} (0.267 kg per kWh × 9.87 kWh per litre); ${ENS_EL}`,
    status: 'source'
  },
  { group: ECONOMY, key: 'eurToDkk', label: 'Exchange rate', value: `1 € = ${p.eurToDkk} kr`, source: "Danmarks Nationalbank: the krone's central rate", status: 'source' },
  price(ECONOMY, 'batteryPrice_eurPerKWh', 'Battery price', [p.batteryPrice_eurPerKWh], ([v]) => `€${v} per kWh`, 'Corvus', 'No quote yet'),
  price(ECONOMY, 'dieselPrice_krPerL', 'Diesel price the operator pays', [p.dieselPrice_krPerL], ([v]) => `${v} kr per litre`, 'the operator', 'Not yet obtained'),
  {
    group: ECONOMY,
    key: 'connectorTower_mkr',
    label: 'Connector tower (Zinus ZPP800)',
    value: p.connectorTower_mkr === null ? 'Unknown – no source yet' : `About ${mkr(p.connectorTower_mkr)}`,
    source: TOWER_ESTIMATE,
    status: p.connectorTower_mkr === null ? 'unknown' : 'assumption',
    confirmWith: 'Zinus'
  },
  price(ECONOMY, 'powerCabinet_mkr', 'Power cabinet behind the tower (such as the Alpitronic HYC1000)', [p.powerCabinet_mkr], ([v]) => mkr(v), 'Alpitronic', 'Not published by Alpitronic'),
  price(ECONOMY, 'receiver_mkr', 'Onboard receiver for the connector', [p.receiver_mkr], ([v]) => mkr(v), 'Zinus', 'Not published by Zinus'),
  price(ECONOMY, 'dcdc_eurPerKW', 'Onboard DC/DC converter', [p.dcdc_eurPerKW, p.dcdc_kW], ([v, kW]) => `€${v} per kW × ${kW} kW`, 'the charger supplier', 'No source yet: neither the size nor the price'),
  price(ECONOMY, 'shipIntegration_mkr', 'Ship integration, yard and class', [p.shipIntegration_mkr], ([v]) => mkr(v), 'the yard', 'No source yet'),
  price(
    ECONOMY,
    'gridConnection_krPerMVA',
    'Grid connection',
    [p.gridConnection_krPerMVA, p.gridConnection_MVA],
    ([v, mva]) => `${thousands(v)} kr per MVA × ${mva} MVA`,
    'NOE',
    `${NOE}, by level: A-lav ${thousands(NOE_2026.connection.aLav_krPerMVA)} kr per MVA, B-høj ${thousands(NOE_2026.connection.bHoej_krPerA)} kr per A, B-lav ${thousands(NOE_2026.connection.bLav_krPerA)} kr per A. NOE decides the level and the size; we don't know them yet`
  ),
  price(ECONOMY, 'transformer_mkr', 'Transformer, if one is needed', [p.transformer_mkr], ([v]) => mkr(v), 'NOE', 'No source: whether one is needed depends on the connection NOE offers'),
  price(
    ECONOMY,
    'cableLength_m',
    'Cable from the grid to the tower',
    [p.cableLength_m, p.cable_krPerM],
    ([m, perM]) => `${m} m at ${perM} kr per m`,
    'NOE',
    'No source: the length and the price depend on where NOE connects'
  ),
  price(ECONOMY, 'contingency_pct', 'Contingency on the investment', [p.contingency_pct], ([v]) => `${v} %`, 'the group', 'No source yet'),
  price(ECONOMY, 'grant_pct', 'Grant', [p.grant_pct], ([v]) => `${v} %`, 'Lemvig Kommune', 'No source yet'),
  price(ECONOMY, 'elPrice_krPerKWh', 'Electricity price, all-in', [p.elPrice_krPerKWh], ([v]) => `${v} kr per kWh`, 'the supplier and NOE', 'No source yet: supplier, NOE tariffs and taxes'),
  price(
    ECONOMY,
    'gridPowerCharge_krPerKW',
    'Grid charges a year',
    [p.gridPowerCharge_krPerKW, p.gridSubscription_kr],
    ([v, sub]) => `${v} kr per kW a year + ${thousands(sub)} kr subscription`,
    'NOE',
    `${NOE}, by level: power charge A-lav ${NOE_2026.powerCharge_krPerKW.aLav}, B-høj ${NOE_2026.powerCharge_krPerKW.bHoej} kr per kW a year; subscription A-lav ${thousands(NOE_2026.subscription_kr.aLav)}, B-høj ${thousands(NOE_2026.subscription_kr.bHoej)}, B-lav ${thousands(NOE_2026.subscription_kr.bLav)} kr a year. It depends on the level NOE decides`
  ),
  price(ECONOMY, 'om_pct', 'Yearly operation and maintenance', [p.om_pct], ([v]) => `${v} % of battery, charger and transformer`, 'the suppliers', 'No source yet'),
  price(ECONOMY, 'gensetMaint_krPerKWh', 'Generator maintenance saved', [p.gensetMaint_krPerKWh], ([v]) => `${v} kr per kWh`, 'the operator', 'No source yet'),
  price(ECONOMY, 'interest_pct', 'Loan terms', [p.interest_pct, p.loanYears], ([r, y]) => `${r} % over ${y} years`, 'Lemvig Kommune', 'No source yet'),

  // --- Emergency ---
  {
    group: 'Emergency',
    key: 'fuelTank_L',
    label: 'Fuel tank volume',
    value: p.fuelTank_L === null ? 'Unknown – not yet obtained' : `${thousands(p.fuelTank_L)} l`,
    source: 'No figure found; the endurance reads "Not verified" until it is filled in',
    status: p.fuelTank_L === null ? 'unknown' : 'source',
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

/** The rows that cover two numbers, by the row's key; every other row covers its own key. */
const ROW_CODES: Partial<Record<string, SheetCode[]>> = {
  dcdc_eurPerKW: ['dcdc_eurPerKW', 'dcdc_kW'],
  cableLength_m: ['cableLength_m', 'cable_krPerM'],
  gridPowerCharge_krPerKW: ['gridPowerCharge_krPerKW', 'gridSubscription_kr'],
  interest_pct: ['interest_pct', 'loanYears']
};

const sourceText = (s: Supplied) => (s.date ? `${s.source} (${s.date})` : s.source);

/**
 * Every value the Assumptions sheet lists, for the numbers `p`. A row whose numbers came from the group's sheet shows
 * the sheet's source and date once all its numbers are known; it stays an assumption only if every part says so.
 */
export function assumptionsFor(p: Params, supplied: SuppliedMap = {}): Assumption[] {
  return listFor(p).map((row) => {
    const codes = ROW_CODES[row.key] ?? [row.key as SheetCode];
    const parts = codes.flatMap((c) => supplied[c] ?? []);
    if (parts.length === 0 || codes.some((c) => p[c] === null)) return row;
    const assumption = parts.every((s) => s.assumption);
    const { confirmWith, ...rest } = row;
    return {
      ...rest,
      ...(row.key === 'connectorTower_mkr' ? { value: mkr(p.connectorTower_mkr as number) } : {}),
      source: [...new Set(parts.map(sourceText))].join('; '),
      status: assumption ? 'assumption' : 'source',
      ...(assumption && confirmWith ? { confirmWith } : {})
    };
  });
}

/** The code's own list: the numbers in `defaults.ts`. The site shows `SITE_ASSUMPTIONS` (`app/site.ts`). */
export const ASSUMPTIONS: Assumption[] = assumptionsFor(DEFAULTS);

export interface Supplier {
  name: string;
  /** What the product is for; the Zinus towers are connectors, the power comes from a cabinet. */
  role: string;
  facts: string[];
  /** Printed price: a quote, a labelled group estimate, or "Unknown" – never an unlabelled guess. */
  price: string;
  source: string;
}

/** The charging equipment the group has looked at (spec §9), for the numbers `p`. Read-only facts for the Economy and Assumptions sheets. */
export const suppliersFor = (p: Params, supplied: SuppliedMap = {}): Supplier[] => [
  {
    name: ZPP800.name,
    role: 'Autonomous connector tower: connects the ship to the charger, does not supply the power',
    facts: [
      '9.5 m tower',
      `DC up to ${ZPP800.dcMax_V} V and ${ZPP800.dcContinuous_A} A continuous`,
      `Connects in ${ZPP800.connectMin_s}–${ZPP800.connectMax_s} s`,
      'Needs the SWC200 unit on board'
    ],
    price:
      supplied.connectorTower_mkr && p.connectorTower_mkr !== null
        ? `${mkr(p.connectorTower_mkr)}: ${supplied.connectorTower_mkr.source}`
        : p.connectorTower_mkr === null
          ? 'Not published'
          : `About ${mkr(p.connectorTower_mkr)}: group estimate, ${ZPP800_PRICE_VS_ZPP500MCS} × the ZPP500MCS quote`,
    source: `Zinus ZPP800 product sheet; price: ${supplied.connectorTower_mkr?.source ?? TOWER_ESTIMATE}`
  },
  {
    name: ZPP500MCS.name,
    role: 'Semi-automatic connector tower with two MCS plugs, does not supply the power',
    facts: [`${ZPP500MCS.dcMax_V} V`, `${ZPP500MCS.plugs} × ${ZPP500MCS.plug_A} A`],
    price: `${mkr(ZPP500MCS.quote_mkr)}: Zinus's quote to the group`,
    source: ZINUS_QUOTE
  },
  {
    name: 'Alpitronic HYC1000',
    role: 'Power cabinet: supplies the 1 MW that a Zinus tower connects to the ship',
    facts: ['1 MW', '150–1000 V DC'],
    price: 'Unknown – not yet obtained',
    source: 'Alpitronic datasheet, via the group'
  }
];

/** The code's own suppliers: the numbers in `defaults.ts`. */
export const SUPPLIERS: Supplier[] = suppliersFor(DEFAULTS);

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

/** The formulas behind the figures (spec §7.1, §7.3, §7.5), with the numbers `p`. */
export const formulasFor = (p: Params): Formula[] => [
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
    formula: `at most ${MODULES['corvus-dolphin-power'].maxC} × capacity into the battery (Corvus's charge rating), plus the ${p.quayPower_kW} kW the ship uses at the quay, up to the charger's kW; overnight there is no quay load; the grid supplies ÷ ${p.chargeEfficiency}`,
    where: 'charging.ts › charging'
  },
  {
    name: 'Usable battery',
    formula: `${p.socMin_pct}–${p.socMax_pct} % of capacity; below ${p.socMin_pct} % the diesel generators take over`,
    where: 'day.ts › simulateDay'
  },
  {
    name: 'Share on battery',
    formula: `1 − diesel energy ÷ the day's energy; diesel saved a year = today's ${thousands(p.baselineDiesel_L)} l (${BASELINE_LOG.days} days of ${BASELINE_LOG.period}, scaled to a year) × the share of the year`,
    where: 'day.ts, economy.ts'
  },
  {
    name: 'Added weight and draught',
    formula: `new modules × ${MODULES['corvus-dolphin-power'].kg} kg − today's ${TODAY.batteryModules} × ${MODULES['pbes-power65'].kg} kg, the module mass alone; draught = ${p.draught_m.toFixed(2)} m + added tonnes ÷ ${p.tpc_tPerCm} t/cm`,
    where: 'weight.ts › weight'
  }
];

/** The code's own formulas: the numbers in `defaults.ts`. */
export const FORMULAS: Formula[] = formulasFor(DEFAULTS);

/** What the model does not do, for the numbers `p`, so a reader knows how far to trust it. */
export const limitationsFor = (p: Params): string[] => [
  'Energy per crossing is one figure per weather; real crossings vary with wind, current and load.',
  `The ${p.quayPower_kW} kW drawn at the quay is an assumption from a daily log, held constant while docked.`,
  `Charging runs at constant power up to ${p.socMax_pct} %: no taper, no battery ageing, no cold or heat.`,
  'The timetable is fixed. A late arrival delays the next departure and the ferry never catches up.',
  "Weight and draught are approximate: the module mass alone, with nothing added for racks or cabling, and one tonnes-per-centimetre figure. This is not a naval-architecture assessment.",
  'The year is the day types weighted by their days; the non-stop days are an assumption.',
  `The economy is ex VAT. Today's diesel and energy a year are ${BASELINE_LOG.days} days of ${BASELINE_LOG.period} scaled to a year, not a measured year, so diesel saved, CO₂ and grid energy are estimates. A price without a source reads "Unknown", and so does every kroner figure that needs it.`,
  "The depth along the route is the sea chart's elevation model, not a survey, and is not corrected for water level."
];

/** The code's own limitations: the numbers in `defaults.ts`. */
export const LIMITATIONS: string[] = limitationsFor(DEFAULTS);

/** Printed on the Assumptions & sources sheet and on the Emergency sheet. */
export const NOT_REGULATORY = 'This is not a regulatory assessment.';
