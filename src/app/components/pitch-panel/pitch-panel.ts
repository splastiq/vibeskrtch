import {
  Component,
  ElementRef,
  ViewChild,
  inject,
  input,
  computed,
  ChangeDetectionStrategy,
  OnDestroy,
} from '@angular/core';
import { AudioService } from '../../services/audio.service';
import { PointerActionDirective } from '../../directives/pointer-action.directive';

const PITCH_TRAVEL_MS = 8100;

@Component({
  selector: 'app-pitch-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pitch-panel.html',
  imports: [PointerActionDirective],
})
export class PitchPanelComponent implements OnDestroy {
  protected readonly audio = inject(AudioService);
  readonly pitchRange = this.audio.pitchRange;
  readonly layout = input<'side' | 'bottom'>('side');
  protected readonly ticks = [10, 20, 30, 40, 60, 70, 80, 90];
  protected stepPitch(direction: -1 | 1): void {
    this.audio.setPitchPercent(Math.round((this.audio.pitchPercent() + direction * 0.1) * 10) / 10);
  }

  @ViewChild('pitchTrack') private trackRef!: ElementRef<HTMLElement>;
  @ViewChild('pitchThumb') private thumbRef!: ElementRef<HTMLElement>;
  private tapStart: { id: number; x: number; y: number; time: number; thumbOffset: number | null } | null = null;
  private lastTap: { x: number; y: number; time: number } | null = null;
  private pitchFrame: number | null = null;
  private lastPitchFrameAt = 0;
  private targetRatio = 0;

  protected readonly wrapperClass = computed(() =>
    this.layout() === 'bottom'
      ? 'group is-horizontal grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-0.5 px-2 py-[0.6rem] deck:gap-3 deck:px-4 text-slate-600 dark:text-[rgba(244,239,229,0.72)]'
      : 'group grid justify-items-center gap-[0.85rem] text-slate-600 dark:text-[rgba(244,239,229,0.72)]',
  );

  protected readonly sliderWrapClass = computed(() =>
    this.layout() === 'bottom'
      ? 'flex min-w-0 items-center gap-0.5 deck:gap-2'
      : 'flex items-stretch gap-[0.8rem]',
  );

  onPitchDown(event: PointerEvent): void {
    if (this.tapStart || event.button !== 0) return;
    const ratio = this.pointerRatio(event);
    const onThumb = this.thumbRef.nativeElement.contains(event.target as Node);
    this.tapStart = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      time: performance.now(),
      thumbOffset: onThumb ? ratio - this.audio.pitchThumbTop() / 100 : null,
    };
    this.trackRef.nativeElement.setPointerCapture(event.pointerId);
    if (!onThumb) this.glideTo(ratio);
  }

  onPitchMove(event: PointerEvent): void {
    const start = this.tapStart;
    if (start?.id !== event.pointerId) return;
    if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 8) {
      this.lastTap = null;
      start.time = -Infinity;
    }
    const ratio = this.pointerRatio(event);
    if (start.thumbOffset === null) this.glideTo(ratio);
    else this.setPitchRatio(ratio - start.thumbOffset);
  }

  onPitchUp(event: PointerEvent): void {
    if (this.tapStart?.id !== event.pointerId) return;
    const start = this.tapStart;
    this.tapStart = null;
    this.stopGlide();
    const el = this.trackRef.nativeElement;
    if (el.hasPointerCapture(event.pointerId)) el.releasePointerCapture(event.pointerId);
    const now = performance.now();
    if (
      start.thumbOffset !== null &&
      event.type === 'pointerup' &&
      now - start.time < 250 &&
      Math.hypot(event.clientX - start.x, event.clientY - start.y) <= 8
    ) {
      if (
        this.lastTap &&
        now - this.lastTap.time < 350 &&
        Math.hypot(event.clientX - this.lastTap.x, event.clientY - this.lastTap.y) <= 24
      ) {
        this.audio.setPitchPercent(0);
        this.lastTap = null;
      } else {
        this.lastTap = { x: event.clientX, y: event.clientY, time: now };
      }
    } else {
      this.lastTap = null;
    }
  }

  ngOnDestroy(): void {
    this.stopGlide();
  }

  private pointerRatio(event: PointerEvent): number {
    const rect = this.trackRef.nativeElement.getBoundingClientRect();
    return this.layout() === 'bottom'
      ? (event.clientX - rect.left) / rect.width
      : (event.clientY - rect.top) / rect.height;
  }

  private setPitchRatio(ratio: number): void {
    this.audio.setPitchPercent((ratio * 2 - 1) * this.pitchRange());
  }

  private glideTo(ratio: number): void {
    this.targetRatio = Math.max(0, Math.min(1, ratio));
    if (this.pitchFrame !== null) return;
    this.lastPitchFrameAt = performance.now();
    this.pitchFrame = requestAnimationFrame(this.advanceGlide);
  }

  private readonly advanceGlide = (time: number): void => {
    this.pitchFrame = null;
    if (!this.tapStart) return;
    const ratio = this.audio.pitchThumbTop() / 100;
    const distance = this.targetRatio - ratio;
    const step = Math.max(0, Math.min(50, time - this.lastPitchFrameAt)) / PITCH_TRAVEL_MS;
    this.lastPitchFrameAt = time;
    if (Math.abs(distance) <= step) {
      this.setPitchRatio(this.targetRatio);
    } else {
      this.setPitchRatio(ratio + Math.sign(distance) * step);
      this.pitchFrame = requestAnimationFrame(this.advanceGlide);
    }
  };

  private stopGlide(): void {
    if (this.pitchFrame !== null) cancelAnimationFrame(this.pitchFrame);
    this.pitchFrame = null;
  }

  onPitchKey(event: KeyboardEvent): void {
    const step = event.shiftKey ? 1 : 0.1;
    const current = this.audio.pitchPercent();
    switch (event.key) {
      case 'ArrowUp':
      case 'ArrowLeft':
        event.preventDefault();
        this.audio.setPitchPercent(current - step);
        break;
      case 'ArrowDown':
      case 'ArrowRight':
        event.preventDefault();
        this.audio.setPitchPercent(current + step);
        break;
      case 'Home':
        event.preventDefault();
        this.audio.setPitchPercent(-this.pitchRange());
        break;
      case 'End':
        event.preventDefault();
        this.audio.setPitchPercent(this.pitchRange());
        break;
      case '0':
        event.preventDefault();
        this.audio.setPitchPercent(0);
        break;
    }
  }
}
