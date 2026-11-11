/** Per-trip CSV for the "Export CSV" button. */
import { formatTime, type DayResult } from './model';

const cell = (v: string | number) => {
  const s = typeof v === 'number' ? String(Math.round(v * 100) / 100) : v;
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function tripsCsv(day: DayResult): string {
  const header = [
    'crossing', 'round trip', 'from', 'to', 'scheduled', 'departs', 'arrives', 'late (min)', 'speed (kn)',
    'crossing (min)', 'energy (kWh)', 'SOC at departure (%)', 'SOC on arrival (%)', 'dock (min)',
    'charged (kWh)', 'shore power to load (kWh)', 'diesel (kWh)', 'SOC at next departure (%)'
  ];
  const rows = day.legs.map((l) => [
    l.n, l.roundTrip, l.from, l.to, formatTime(l.scheduled), formatTime(l.depart), formatTime(l.arrive),
    l.late_min, l.speed_kn, l.crossing_min, l.energy_kWh, l.socDep_pct, l.socArr_pct, l.dock_min,
    l.charged_kWh, l.shoreToLoad_kWh, l.diesel_kWh, l.socNext_pct
  ]);
  return [header, ...rows].map((r) => r.map(cell).join(',')).join('\n') + '\n';
}

export function download(filename: string, content: string, type = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob(['﻿' + content], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
