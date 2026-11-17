/**
 * The day clock: the minute of the day every sheet shows, and the time-lapse that plays it (spec §6.4).
 * Everything that moves reads `stateAt(day, clock.t)`, so the picture never disagrees with the numbers.
 * One `requestAnimationFrame` loop (`run`) drives `tick` while playing; nothing else keeps time.
 */
import type { DayResult } from '../model/day';
import { MIN_PER_DAY } from '../model/timetable';

/** Time-lapse speeds: day minutes per real minute. ×300 plays a day in about 3 minutes. */
export const SPEEDS = [60, 300, 600, 1800] as const;

export interface Window {
  from: number;
  to: number;
}

/** The longest real time one frame may advance, so a hidden tab doesn't leap hours on return. */
const MAX_FRAME_MS = 200;

/**
 * The part of the day worth playing: half an hour before the first departure to midnight, or to half an hour
 * after the last arrival when a slow day runs past midnight.
 */
export function dayWindow(day: DayResult): Window {
  const first = day.trips[0]?.departThyboron ?? day.departures[0];
  const last = day.trips.at(-1)?.arriveThyboron;
  if (first === undefined || last === undefined) return { from: 0, to: MIN_PER_DAY };
  return { from: first - 30, to: Math.max(last + 30, MIN_PER_DAY) };
}

/** "06:06", "8:45" or plain minutes ("366") from the address bar; null for anything else. */
export function parseTime(s: string | null): number | null {
  if (!s) return null;
  const hm = /^(\d{1,2}):(\d{2})$/.exec(s);
  if (hm) {
    const h = Number(hm[1]);
    const m = Number(hm[2]);
    return h < 24 && m < 60 ? h * 60 + m : null;
  }
  return /^\d+$/.test(s) ? Number(s) : null;
}

export class Clock {
  /** Minutes after midnight; 08:45 by default, docked at Thyborøn and charging (the reference). */
  t = $state(525);
  playing = $state(false);
  /** Day minutes per real minute, one of `SPEEDS`. */
  speed = $state<number>(300);

  play() {
    this.playing = true;
  }

  pause() {
    this.playing = false;
  }

  toggle() {
    this.playing = !this.playing;
  }

  seek(t: number) {
    this.t = t;
  }

  /** Brings the clock back into the window, for when the day gets shorter under it (a faster speed) or `?t=` is out of range. */
  clamp(w: Window) {
    this.t = Math.min(w.to, Math.max(w.from, this.t));
  }

  /** Step by `min` minutes (←/→ give ±15), stopping at the ends of the window. */
  jump(min: number, w: Window) {
    this.t = Math.min(w.to, Math.max(w.from, this.t + min));
  }

  /** Advance by `dt_ms` of real time at the current speed; past the end of the window, wrap to its start. */
  tick(dt_ms: number, w: Window) {
    const t = this.t + (dt_ms / 60000) * this.speed;
    this.t = t > w.to ? w.from + (t - w.to) : t;
  }

  /** Runs the animation loop until the returned function is called. */
  run(window: () => Window): () => void {
    let last = performance.now();
    const frame = (now: number) => {
      this.tick(Math.min(now - last, MAX_FRAME_MS), window());
      last = now;
      id = requestAnimationFrame(frame);
    };
    let id = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(id);
  }
}

/** The one clock every sheet reads. */
export const clock = new Clock();

/**
 * What a key does on the sheet: space plays and pauses, ←/→ jump 15 minutes. Keys typed into a field or a
 * slider stay theirs, and space on a button presses the button.
 */
export function dayKey(key: string, on: 'field' | 'button' | 'other'): 'toggle' | -15 | 15 | null {
  if (on === 'field') return null;
  if (key === ' ') return on === 'button' ? null : 'toggle';
  if (key === 'ArrowLeft') return -15;
  if (key === 'ArrowRight') return 15;
  return null;
}
