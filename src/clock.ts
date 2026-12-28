import type { Color } from './chess.js';

export type Times = Record<Color, number>;

export class ChessClock {
  private elapsed: Times = {w: 0, b: 0};
  private started: number | null = null;
  private color: Color = 'w';

  constructor(privateNow: () => number = () => performance.now()) {
    this.now = privateNow;
  }
  private now: () => number;

  reset() {
    this.elapsed = {w: 0, b: 0};
    this.started = null;
    this.color = 'w';
  }
  pause() {
    if (this.started !== null) this.elapsed[this.color] += this.now() - this.started;
    this.started = null;
  }
  resume(color: Color) {
    if (this.started !== null) return;
    this.color = color;
    this.started = this.now();
  }
  snapshot(): Times {
    const times = {...this.elapsed};
    if (this.started !== null) times[this.color] += this.now() - this.started;
    return times;
  }
  restore(times: Times) {
    this.elapsed = {...times};
    this.started = null;
  }
  isRunning(color: Color) { return this.started !== null && this.color === color; }
}

export function formatTime(ms: number): string {
  const seconds = Math.floor(Math.max(0,ms)/1000);
  return String(Math.floor(seconds/60)).padStart(2,'0') + ':' + String(seconds%60).padStart(2,'0');
}
