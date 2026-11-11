/**
 * UI metadata for every numeric knob: label, unit, slider range and the source/assumption note shown
 * in its info tooltip. Default values are in `defaults.ts`.
 */
import type { Params } from './defaults';

export type NumericKey = { [K in keyof Params]: Params[K] extends number ? K : never }[keyof Params];
export type BooleanKey = { [K in keyof Params]: Params[K] extends boolean ? K : never }[keyof Params];

export interface KnobMeta {
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  /** Source or explanation, shown in the info tooltip. */
  info: string;
  /** Show the "Assumption – ask Lemvig" chip. */
  assumption?: boolean;
  /** Values the number field will not go beyond (defaults to 0 … ∞ when min ≥ 0). */
  hardMin?: number;
  hardMax?: number;
}

export const KNOBS: Record<NumericKey, KnobMeta> = {
  // 1. Sailing / power
  routeDistance_m: {
    label: 'Route distance',
    unit: 'm',
    min: 1500,
    max: 4000,
    step: 10,
    info: 'Distance sailed per crossing. The straight line between the terminals is 2360 m; 2400 m allows for the approach.'
  },
  cruiseSpeed_kn: {
    label: 'Cruise speed',
    unit: 'kn',
    min: 4,
    max: 11,
    step: 0.1,
    info: 'Speed through the water. AIS data shows Kanalen sailing at ≈ 7.9 kn.',
    hardMin: 0.1
  },
  manoeuvreTime_min: {
    label: 'Manoeuvre time',
    unit: 'min',
    min: 0,
    max: 6,
    step: 0.5,
    info: 'Per crossing: leaving and approaching the berth. Fixed, not speed dependent.',
    assumption: true
  },
  manoeuvreEnergy_kWh: {
    label: 'Manoeuvre energy',
    unit: 'kWh',
    min: 0,
    max: 40,
    step: 1,
    info: 'Per crossing, on top of the cruise energy. Fixed, not speed dependent.',
    assumption: true
  },
  refPower_kW: {
    label: 'Propulsion power at reference speed',
    unit: 'kW',
    min: 100,
    max: 748,
    step: 1,
    info: 'Calibrated so that a crossing at 8 kn takes ≈ 12 min and uses ≈ 90 kWh.',
    assumption: true
  },
  refSpeed_kn: {
    label: 'Reference speed',
    unit: 'kn',
    min: 4,
    max: 11,
    step: 0.1,
    info: 'The speed at which the reference power applies.',
    hardMin: 0.1
  },
  speedExponent: {
    label: 'Speed exponent n',
    unit: '',
    min: 2.5,
    max: 3.5,
    step: 0.05,
    info: 'Propeller law P ∝ vⁿ. n = 3 is the classic cube law; shallow water and hull form move it.'
  },
  maxPropulsion_kW: {
    label: 'Installed propulsion',
    unit: 'kW',
    min: 300,
    max: 1500,
    step: 1,
    info: 'Danfoss 2019 case study: 2 × 374 kW = 748 kW.'
  },
  current_kn: {
    label: 'Current',
    unit: 'kn',
    min: -3,
    max: 3,
    step: 0.1,
    info: 'Positive = helps Thyborøn → Agger and slows the return. Speed over ground = speed ± current.',
    hardMin: -10,
    hardMax: 10
  },
  hotelLoad_kW: {
    label: 'Hotel load while sailing',
    unit: 'kW',
    min: 0,
    max: 100,
    step: 1,
    info: 'Lights, ventilation, heating, pumps, electronics.',
    assumption: true
  },

  // 2. Battery
  batteryCapacity_kWh: {
    label: 'Battery capacity',
    unit: 'kWh',
    min: 100,
    max: 2000,
    step: 1,
    info: "Nameplate capacity. Today: 2 × 78 kWh = 156 kWh (Danfoss 2019)."
  },
  kgPerKWh: {
    label: 'Weight per kWh',
    unit: 'kg/kWh',
    min: 3,
    max: 20,
    step: 0.1,
    info: 'System weight from the datasheet (set by the chemistry preset). The installation factor is on the Weight tab.'
  },
  maxC: {
    label: 'Max charge C-rate',
    unit: 'C',
    min: 0.1,
    max: 4,
    step: 0.1,
    info: 'Max charge power = C-rate × capacity. LTO 3 C and today’s 2 C are assumptions.'
  },
  eurPerKWh: {
    label: 'Battery price',
    unit: '€/kWh',
    min: 0,
    max: 1500,
    step: 10,
    info: 'Installed system price per kWh (set by the chemistry preset).'
  },
  socMin_pct: {
    label: 'Min SOC',
    unit: '%',
    min: 0,
    max: 50,
    step: 1,
    info: 'Below this the diesel generators take over. Øresundslinjen starts diesel below 30 %.',
    hardMax: 100
  },
  socMax_pct: {
    label: 'Max SOC',
    unit: '%',
    min: 50,
    max: 100,
    step: 1,
    info: 'Charging stops here. Øresundslinjen charges to ≈ 83 %.',
    hardMax: 100
  },

  // 3. Charging
  thyboron_kVA: {
    label: 'Charger at Thyborøn',
    unit: 'kVA',
    min: 0,
    max: 3000,
    step: 5,
    info: "Today's shore connection is 45 kVA (Danfoss 2019)."
  },
  agger_kVA: {
    label: 'Charger at Agger',
    unit: 'kVA',
    min: 0,
    max: 3000,
    step: 5,
    info: 'There is no shore connection at Agger today.'
  },
  powerFactor: {
    label: 'Power factor',
    unit: '',
    min: 0.8,
    max: 1,
    step: 0.01,
    info: 'kW = kVA × power factor.',
    hardMax: 1
  },
  chargeEfficiency: {
    label: 'Charging efficiency',
    unit: '',
    min: 0.8,
    max: 1,
    step: 0.01,
    info: 'Share of the shore power that ends up in the battery (converter + battery losses).',
    hardMax: 1
  },
  connectionTime_s: {
    label: 'Connection time',
    unit: 's',
    min: 0,
    max: 120,
    step: 1,
    info: 'Subtracted from every dock stop before charging starts. Zinus ZPP800: 20–45 s.'
  },
  voltage_V: {
    label: 'Charging voltage',
    unit: 'V',
    min: 400,
    max: 1500,
    step: 10,
    info: 'Zinus ZPP800: DC up to 1500 V, AC up to 1000 V. Higher voltage = less current.'
  },
  ampsPerCable: {
    label: 'Current per cable',
    unit: 'A',
    min: 100,
    max: 2000,
    step: 10,
    info: 'Used for "cables needed". 690 A per cable matches 8 × 690 = 5520 A DC on the ZPP800.',
    assumption: true,
    hardMin: 1
  },
  dockPower_kW: {
    label: 'Load while docked',
    unit: 'kW',
    min: 0,
    max: 150,
    step: 1,
    info: 'Hotel load + propellers holding the ferry against the berth. Shore power covers it first when a charger is present.',
    assumption: true
  },

  // 4. Timetable
  customHeadway_min: {
    label: 'Headway',
    unit: 'min',
    min: 20,
    max: 120,
    step: 5,
    info: 'Time between Thyborøn departures in the custom timetable.',
    hardMin: 5
  },
  aggerOffset_min: {
    label: 'Agger offset',
    unit: 'min',
    min: 10,
    max: 40,
    step: 1,
    info: 'Agger departs this long after the matching Thyborøn departure (timetable: 20 min).'
  },
  slowSpeed_kn: {
    label: 'Slow speed (hourly service)',
    unit: 'kn',
    min: 4,
    max: 11,
    step: 0.1,
    info: 'Used when the next Thyborøn departure is ≥ 50 min away; the 40-minute peaks keep the cruise speed.',
    hardMin: 0.1
  },

  // 5. Economy
  sfc_gPerKWh: {
    label: 'Diesel consumption (SFC)',
    unit: 'g/kWh',
    min: 180,
    max: 260,
    step: 1,
    info: 'Specific fuel consumption of the generators.'
  },
  dieselDensity: {
    label: 'Diesel density',
    unit: 'kg/l',
    min: 0.8,
    max: 0.9,
    step: 0.01,
    info: '0.85 kg/l → 220 g/kWh ÷ 850 g/l = 0.259 l/kWh.'
  },
  dieselPrice_krPerL: {
    label: 'Diesel price',
    unit: 'kr/l',
    min: 4,
    max: 16,
    step: 0.1,
    info: 'Price paid by the operator. Ask the operator for the real figure.',
    assumption: true
  },
  dieselMaint_krPerKWh: {
    label: 'Generator maintenance',
    unit: 'kr/kWh',
    min: 0,
    max: 1,
    step: 0.01,
    info: 'Maintenance cost per kWh produced by the diesel generators.',
    assumption: true
  },
  elPrice_krPerKWh: {
    label: 'Electricity price',
    unit: 'kr/kWh',
    min: 0,
    max: 3,
    step: 0.05,
    info: 'Ex VAT. DK1 on 7 Oct 2026 ≈ 1.80 kr/kWh incl. VAT; elafgift is almost zero in 2026–27. Slide down for a cheap wind-power scenario.'
  },
  co2Diesel_kgPerL: {
    label: 'CO₂ from diesel',
    unit: 'kg/l',
    min: 2,
    max: 3.5,
    step: 0.01,
    info: '2.68 kg CO₂ per litre of marine gas oil.'
  },
  co2Grid_kgPerKWh: {
    label: 'CO₂ from grid power',
    unit: 'kg/kWh',
    min: 0,
    max: 0.5,
    step: 0.01,
    info: 'Average Danish grid mix.',
    assumption: true
  },
  eurToDkk: {
    label: 'Exchange rate',
    unit: 'kr/€',
    min: 7,
    max: 8,
    step: 0.01,
    info: 'DKK is pegged to the euro at ≈ 7.46.'
  },
  inverter_eurPerKW: {
    label: 'Inverter / converter',
    unit: '€/kW',
    min: 0,
    max: 300,
    step: 5,
    info: 'Sized to the largest charging power into the battery.',
    assumption: true
  },
  shipIntegration_mkr: {
    label: 'Ship integration',
    unit: 'mio. kr',
    min: 0,
    max: 20,
    step: 0.1,
    info: 'Yard work, battery room, cabling and class approval for a new battery.',
    assumption: true
  },
  charger_mkr: {
    label: 'Charger hardware per quay',
    unit: 'mio. kr',
    min: 0,
    max: 20,
    step: 0.1,
    info: 'Shore charger incl. automatic plug-in connector, per quay that gets a bigger charger than today.',
    assumption: true
  },
  gridFee_krPerKW: {
    label: 'Grid connection fee',
    unit: 'kr/kW',
    min: 0,
    max: 5000,
    step: 1,
    info: 'N1 2026 connection fee, ex VAT, on the charger kW.'
  },
  cableLength_m: {
    label: 'Grid cable length per quay',
    unit: 'm',
    min: 0,
    max: 3000,
    step: 10,
    info: 'From the nearest grid point to the charger.',
    assumption: true
  },
  cable_krPerM: {
    label: 'Grid cable price',
    unit: 'kr/m',
    min: 0,
    max: 2000,
    step: 10,
    info: 'Installed cable, per metre.',
    assumption: true
  },
  grant_pct: {
    label: 'State grant',
    unit: '%',
    min: 0,
    max: 75,
    step: 1,
    info: 'Share of the CAPEX paid by a state grant.',
    hardMax: 100
  },
  interest_pct: {
    label: 'Interest rate',
    unit: '%',
    min: 0,
    max: 10,
    step: 0.1,
    info: 'Loan interest for the municipality.'
  },
  loanYears: {
    label: 'Loan period',
    unit: 'years',
    min: 5,
    max: 30,
    step: 1,
    info: 'The net CAPEX is paid back as an annuity over this many years.',
    hardMin: 1
  },
  batteryLifetime_years: {
    label: 'Battery lifetime',
    unit: 'years',
    min: 5,
    max: 25,
    step: 1,
    info: 'A replacement reserve of battery cost ÷ lifetime is set aside every year.',
    assumption: true,
    hardMin: 1
  },

  // 6. Weight & draught
  installFactor: {
    label: 'Installation factor',
    unit: '×',
    min: 1,
    max: 2,
    step: 0.05,
    info: 'Racks, cooling, fire protection and cabling on top of the battery system weight.',
    assumption: true
  },
  tpc_tPerCm: {
    label: 'Tonnes per cm immersion',
    unit: 't/cm',
    min: 2,
    max: 8,
    step: 0.1,
    info: 'From the 2016 design: LBP 42.3 m × 11.5 m × Cwp 0.85 × ρ 1.02 ≈ 4.2 t/cm (VVM-redegørelse Agger 2016).'
  },
  dwt_t: {
    label: 'Deadweight',
    unit: 't',
    min: 50,
    max: 300,
    step: 1,
    info: 'VVM-redegørelse Agger 2016: 150 t.'
  },
  designDraught_m: {
    label: 'Design draught',
    unit: 'm',
    min: 1.5,
    max: 3,
    step: 0.01,
    info: 'VVM-redegørelse Agger 2016: 2.20 m.'
  },
  carWeight_t: {
    label: 'Average car',
    unit: 't',
    min: 1,
    max: 2.5,
    step: 0.05,
    info: 'Used to express added weight as cars that can no longer be carried.'
  },
  dieselRemoved_m3: {
    label: 'Diesel no longer carried',
    unit: 'm³',
    min: 0,
    max: 30,
    step: 0.5,
    info: 'Design tank 30 m³. An emergency reserve of 6–8 h needs only ≈ 1–3 m³. × 0.85 t/m³.',
    assumption: true
  },
  ballastRemoved_t: {
    label: 'Ballast / trim water removed',
    unit: 't',
    min: 0,
    max: 37,
    step: 0.5,
    info: 'Design trim tanks: 2 × 18.1 m³.',
    assumption: true
  },
  generatorRemoved_t: {
    label: 'Generator removed',
    unit: 't',
    min: 0,
    max: 20,
    step: 0.5,
    info: 'Default 0 – Lemvig wants to keep the gensets.',
    assumption: true
  }
};
