<!--
  Reusable Chart.js line chart: one y-axis, 2px lines, hairline grid, a crosshair tooltip, optional
  highlighted point, horizontal reference lines and a shaded band. Colours follow the light/dark theme.
-->
<script lang="ts" module>
  import {
    Chart,
    Filler,
    LinearScale,
    LineController,
    LineElement,
    PointElement,
    Tooltip,
    type ChartConfiguration,
    type Plugin
  } from 'chart.js';

  Chart.register(LineController, LineElement, PointElement, LinearScale, Tooltip, Filler);

  export interface Point {
    x: number;
    y: number | null;
  }
  export interface Series {
    label: string;
    data: Point[];
    /** "series" = the data colour, "muted" = de-emphasised ink. */
    tone?: 'series' | 'muted';
    /** Fill a 10 % wash down to the axis. */
    fill?: boolean;
    /** Grey out the part of the line where this returns true (e.g. not achievable). */
    dim?: (x: number) => boolean;
  }
  export interface Marker {
    x: number;
    y: number;
    label: string;
    /** Which side of the point the label goes on (keep it off a rising/falling line). */
    side?: 'left' | 'right';
    /** Put the label under the point (e.g. for a minimum). */
    below?: boolean;
  }
  export interface RefLine {
    y: number;
    label: string;
  }
</script>

<script lang="ts">
  import { onMount } from 'svelte';
  import { theme } from '$lib/ui.svelte';

  let {
    series,
    ariaLabel,
    xTitle,
    yTitle,
    xMin,
    xMax,
    yMin,
    yMax,
    xStep,
    xTick = (v: number) => String(v),
    yTick = (v: number) => String(v),
    tooltipTitle = (x: number) => String(x),
    tooltipValue = (y: number) => String(y),
    marker,
    refLines = [],
    band,
    height = 260
  }: {
    series: Series[];
    ariaLabel: string;
    xTitle: string;
    yTitle: string;
    xMin?: number;
    xMax?: number;
    yMin?: number;
    yMax?: number;
    xStep?: number;
    xTick?: (v: number) => string;
    yTick?: (v: number) => string;
    tooltipTitle?: (x: number) => string;
    tooltipValue?: (y: number, series: string) => string;
    marker?: Marker;
    refLines?: RefLine[];
    band?: { from: number; to: number };
    height?: number;
  } = $props();

  let canvas: HTMLCanvasElement;
  let chart: Chart<'line', Point[]> | undefined;

  const css = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

  function palette() {
    void theme.mode; // re-read the tokens when the theme flips
    return {
      series: css('--series-1'),
      muted: css('--muted'),
      ink: css('--ink'),
      ink2: css('--ink-2'),
      grid: css('--grid'),
      surface: css('--surface')
    };
  }

  /** Shaded band + reference lines under the data, highlighted point + its label on top. */
  const overlays: Plugin<'line'> = {
    id: 'overlays',
    beforeDatasetsDraw(c) {
      const { ctx, chartArea: a, scales } = c;
      const col = (c.options.plugins as any).overlays as ReturnType<typeof palette> & {
        band?: { from: number; to: number };
        refLines: RefLine[];
      };
      ctx.save();
      if (col.band) {
        const y1 = scales.y.getPixelForValue(col.band.to);
        const y2 = scales.y.getPixelForValue(col.band.from);
        ctx.fillStyle = col.series;
        ctx.globalAlpha = 0.08;
        ctx.fillRect(a.left, y1, a.right - a.left, y2 - y1);
        ctx.globalAlpha = 1;
      }
      ctx.font = '12px Roboto, system-ui, sans-serif';
      for (const r of col.refLines) {
        const y = Math.round(scales.y.getPixelForValue(r.y)) + 0.5;
        ctx.strokeStyle = col.muted;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(a.left, y);
        ctx.lineTo(a.right, y);
        ctx.stroke();
        ctx.fillStyle = col.ink2;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'bottom';
        ctx.fillText(r.label, a.right - 4, y - 3);
      }
      ctx.restore();
    },
    afterDatasetsDraw(c) {
      const { ctx, chartArea: a, scales, tooltip } = c;
      const col = (c.options.plugins as any).overlays as ReturnType<typeof palette> & { marker?: Marker };
      ctx.save();
      // crosshair
      const active = tooltip?.getActiveElements?.() ?? [];
      if (active.length) {
        const x = Math.round(active[0].element.x) + 0.5;
        ctx.strokeStyle = col.muted;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, a.top);
        ctx.lineTo(x, a.bottom);
        ctx.stroke();
      }
      const m = col.marker;
      if (m && Number.isFinite(m.y)) {
        const x = scales.x.getPixelForValue(m.x);
        const y = scales.y.getPixelForValue(m.y);
        if (x >= a.left - 1 && x <= a.right + 1) {
          ctx.beginPath();
          ctx.arc(x, y, 6, 0, Math.PI * 2);
          ctx.fillStyle = col.surface;
          ctx.fill();
          ctx.beginPath();
          ctx.arc(x, y, 4.5, 0, Math.PI * 2);
          ctx.fillStyle = col.series;
          ctx.fill();
          ctx.font = '500 12px Roboto, system-ui, sans-serif';
          ctx.fillStyle = col.ink;
          const width = ctx.measureText(m.label).width;
          let left = m.side ? m.side === 'left' : x > a.left + (a.right - a.left) * 0.6;
          if (left && x - 10 - width < a.left) left = false;
          if (!left && x + 10 + width > a.right) left = true;
          ctx.textAlign = m.below ? 'center' : left ? 'right' : 'left';
          ctx.textBaseline = m.below ? 'top' : 'bottom';
          if (m.below) {
            const cx = Math.min(a.right - width / 2, Math.max(a.left + width / 2, x));
            ctx.fillText(m.label, cx, Math.min(a.bottom - 16, y + 10));
          } else {
            ctx.fillText(m.label, x + (left ? -10 : 10), Math.max(a.top + 14, y - 8));
          }
        }
      }
      ctx.restore();
    }
  };

  function config(): ChartConfiguration<'line', Point[]> {
    const col = palette();
    return {
      type: 'line',
      data: {
        datasets: series.map((s) => {
          const color = s.tone === 'muted' ? col.muted : col.series;
          return {
            label: s.label,
            data: s.data.map((p) => ({ x: p.x, y: p.y })),
            borderColor: color,
            backgroundColor: color + '1a',
            borderWidth: 2,
            borderCapStyle: 'round',
            borderJoinStyle: 'round',
            pointRadius: 0,
            pointHoverRadius: 5,
            pointHoverBorderWidth: 2,
            pointHoverBorderColor: col.surface,
            pointHoverBackgroundColor: color,
            pointHitRadius: 12,
            fill: s.fill ? 'origin' : false,
            tension: 0,
            spanGaps: false,
            segment: s.dim
              ? {
                  borderColor: (ctx) => (s.dim!((ctx.p0 as any).parsed.x) ? col.muted : color)
                }
              : undefined
          };
        })
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        parsing: false,
        normalized: true,
        interaction: { mode: 'nearest', axis: 'x', intersect: false },
        layout: { padding: { top: 8, right: 8 } },
        scales: {
          x: {
            type: 'linear',
            min: xMin,
            max: xMax,
            title: { display: true, text: xTitle, color: col.ink2, font: { size: 12 } },
            grid: { color: col.grid, lineWidth: 1, drawTicks: false },
            border: { color: col.grid },
            ticks: {
              color: col.ink2,
              padding: 6,
              stepSize: xStep,
              maxRotation: 0,
              autoSkipPadding: 12,
              callback: (v) => xTick(Number(v))
            }
          },
          y: {
            type: 'linear',
            min: yMin,
            max: yMax,
            title: { display: true, text: yTitle, color: col.ink2, font: { size: 12 } },
            grid: { color: col.grid, lineWidth: 1, drawTicks: false },
            border: { display: false },
            ticks: { color: col.ink2, padding: 6, callback: (v) => yTick(Number(v)) }
          }
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: col.surface,
            titleColor: col.ink2,
            bodyColor: col.ink,
            borderColor: col.grid,
            borderWidth: 1,
            padding: 10,
            displayColors: series.length > 1,
            boxWidth: 12,
            boxHeight: 2,
            titleFont: { weight: 'normal' },
            bodyFont: { weight: 'bold' },
            callbacks: {
              title: (items) => (items.length ? tooltipTitle(items[0].parsed.x ?? 0) : ''),
              label: (item) => tooltipValue(item.parsed.y ?? 0, item.dataset.label ?? '')
            }
          },
          // read by the overlays plugin
          ...({ overlays: { ...col, marker, refLines, band } } as object)
        }
      },
      plugins: [overlays]
    };
  }

  onMount(() => {
    chart = new Chart(canvas, config());
    return () => chart?.destroy();
  });

  $effect(() => {
    const next = config();
    if (!chart) return;
    chart.data = next.data;
    chart.options = next.options!;
    chart.update('none');
  });
</script>

<div class="chart" style:height="{height}px" role="img" aria-label={ariaLabel}>
  <canvas bind:this={canvas} aria-hidden="true"></canvas>
</div>

<style>
  .chart {
    position: relative;
    width: 100%;
    min-width: 0;
  }
</style>
