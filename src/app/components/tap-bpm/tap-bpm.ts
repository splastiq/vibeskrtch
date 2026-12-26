import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { PointerActionDirective } from '../../directives/pointer-action.directive';

const SESSION_GAP_MS = 2000;
const MAX_INTERVALS = 5;

@Component({
  selector: 'app-tap-bpm',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PointerActionDirective],
  template: `
    <button type="button" class="flex h-[4.5rem] w-[4.5rem] flex-col items-center justify-center rounded-full bg-[var(--track-surface)] text-slate-900 transition-colors active:bg-black/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent dark:text-[#f4efe5] dark:active:bg-black/35"
      aria-label="Tap to measure BPM" appPointerAction (activated)="tap()">
      <span class="text-xl font-semibold leading-none tabular-nums" aria-hidden="true">{{ bpm() ?? 'TAP' }}</span>
      <span class="mt-1 text-sm leading-none text-neutral-600 dark:text-neutral-400" aria-hidden="true">BPM</span>
    </button>
    <span class="sr-only" role="status">{{ bpm() === null ? '' : bpm() + ' beats per minute' }}</span>
  `,
})
export class TapBpmComponent {
  protected readonly bpm = signal<number | null>(null);
  private lastTap: number | null = null;
  private readonly intervals: number[] = [];

  protected tap(now = performance.now()): void {
    const interval = this.lastTap === null ? 0 : now - this.lastTap;
    this.lastTap = now;
    if (interval <= 0 || interval > SESSION_GAP_MS) {
      this.intervals.length = 0;
      this.bpm.set(null);
      return;
    }

    this.intervals.push(interval);
    if (this.intervals.length > MAX_INTERVALS) this.intervals.shift();
    const total = this.intervals.reduce((sum, duration) => sum + duration, 0);
    this.bpm.set(Math.round(60000 * this.intervals.length / total));
  }
}
