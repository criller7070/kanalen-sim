<!--
  "Battery over the day" (spec §4, §6.2): the battery level from the model's timeline, amber rush bands,
  the battery window's floor in red and its ceiling, the lowest return marked, and a "now" cursor that picks the moment.
-->
<script lang="ts">
  import type { Params } from '$lib/model/defaults';
  import { stateAt, type DayResult } from '$lib/model/day';
  import { formatClock, type ScheduleRow } from '$lib/model/schedule';
  import { momentLine, num, windowMarks } from '$lib/app/format';
  import LineChart from './chart/LineChart.svelte';
  import { rushSpans, socSeries } from './chart/scale';

  interface Props {
    day: DayResult;
    rows: ScheduleRow[];
    p: Params;
    now: number;
    onpick: (t: number) => void;
  }

  let { day, rows, p, now, onpick }: Props = $props();

  const series = $derived([{ points: socSeries(day), stroke: 'var(--charge)', fill: 'var(--charge-tint)' }]);

  /** From the hour before the first departure to the hour after the last arrival, ticks every 3 h (6 h past 20 h). */
  const x = $derived.by(() => {
    const first = rows[0]?.departThyboron ?? 360;
    const last = rows.at(-1)?.arriveThyboron ?? 1140;
    const min = Math.floor((first - 10) / 60) * 60;
    const max = Math.ceil((last + 10) / 60) * 60;
    const every = max - min > 20 * 60 ? 360 : 180;
    const ticks: number[] = [];
    for (let t = Math.ceil(min / every) * every; t <= max; t += every) ticks.push(t);
    return { min, max, ticks, format: formatClock };
  });
  const y = { min: 0, max: 100, ticks: [0, 50, 100], format: (v: number) => num(v) };

  const bands = $derived(rushSpans(rows).map((s) => ({ ...s, label: 'Rush', fill: 'rgba(232, 131, 58, 0.13)' })));
  const hlines = $derived(windowMarks(p).map((m) => ({ y: m.pct, label: m.label, stroke: m.kind === 'max' ? 'var(--hair)' : 'var(--red)' })));
  const low = $derived(rows.find((r) => r.lowest));
  const marker = $derived(low ? { x: low.arriveThyboron, y: low.socReturn_pct, label: `${num(low.socReturn_pct)} %` } : undefined);
  const cursorLabel = $derived(`${formatClock(now)} · ${num(stateAt(day, now).soc_pct)} %`);
</script>

<LineChart
  {series}
  {x}
  {y}
  {bands}
  {hlines}
  {marker}
  cursor={now}
  {cursorLabel}
  {onpick}
  label="Battery over the day, in percent. Pick a moment."
  tooltip={(t) => momentLine(stateAt(day, t), p.plugTime_min)}
/>
