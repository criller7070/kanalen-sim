/** The app's single reactive store: the knobs (`p`) and everything the model derives from them. */
import {
  applyPreset,
  chemistryValues,
  DEFAULTS,
  VOLTAGE_RANGE,
  type ChemistryId,
  type CurrentType,
  type Params,
  type Preset
} from './defaults';
import * as M from './model';

export type TabId = 'sailing' | 'battery' | 'day' | 'economy' | 'weight' | 'sources';

export const TABS: { id: TabId; label: string; icon: string }[] = [
  { id: 'sailing', label: 'Sailing', icon: 'directions_boat' },
  { id: 'battery', label: 'Battery & charging', icon: 'battery_charging_full' },
  { id: 'day', label: 'Day simulation', icon: 'schedule' },
  { id: 'economy', label: 'Economy', icon: 'payments' },
  { id: 'weight', label: 'Weight & draught', icon: 'scale' },
  { id: 'sources', label: 'Assumptions & sources', icon: 'menu_book' }
];

class Sim {
  p = $state<Params>({ ...DEFAULTS });
  tab = $state<TabId>('sailing');

  sailing = $derived(M.sailing(this.p));
  chargers = $derived(M.chargers(this.p));
  day = $derived(M.simulateDay(this.p));
  economy = $derived(M.economy(this.p));
  weight = $derived(M.weight(this.p));
  warnings = $derived(M.collectWarnings(this.p, this.day));

  reset() {
    this.p = { ...DEFAULTS };
  }

  load(p: Params) {
    this.p = { ...p };
  }

  applyPreset(preset: Preset) {
    this.p = applyPreset($state.snapshot(this.p), preset);
  }

  /** True when every value the preset sets matches the current knobs. */
  presetActive(preset: Preset): boolean {
    const target = applyPreset($state.snapshot(this.p), preset);
    return (Object.keys(target) as (keyof Params)[]).every((k) => target[k] === this.p[k]);
  }

  setChemistry(id: ChemistryId) {
    Object.assign(this.p, chemistryValues(id));
  }

  /** Switching DC ⇄ AC keeps the voltage inside the new range. */
  setCurrentType(t: CurrentType) {
    const r = VOLTAGE_RANGE[t];
    this.p.currentType = t;
    this.p.voltage_V = Math.min(r.max, Math.max(r.min, this.p.voltage_V));
  }
}

export const sim = new Sim();
