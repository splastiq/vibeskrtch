import { Component, computed, effect, inject, signal, untracked, ChangeDetectionStrategy, OnDestroy } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { AudioService } from '../../services/audio.service';
import { CueService } from '../../services/cue.service';
import { PreferencesService } from '../../services/preferences.service';
import { TrackAnalysisService } from '../../services/track-analysis.service';
import { formatTime, formatRemainingTime, formatBitrate, formatLoopTime } from '../../utils/format.utils';
import { WaveformComponent } from '../waveform/waveform';
import { PointerActionDirective } from '../../directives/pointer-action.directive';
import { LOOP_BEAT_SIZES, loopSizeLabel } from '../../services/loop.helpers';

@Component({
  selector: 'app-control-panel',
  templateUrl: './control-panel.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [WaveformComponent, PointerActionDirective, NgTemplateOutlet],
  host: { '(window:blur)': 'releaseMute(); cues.onPointerUp()' },
})
export class ControlPanelComponent implements OnDestroy {
  private mutePointer: number | null = null;

  constructor() {
    effect(() => {
      if (!this.preferences.showMute()) untracked(() => this.releaseMute());
    });
    effect(() => {
      if (!this.preferences.showCues()) untracked(() => this.cues.onPointerUp());
    });
  }

  holdMute(event: PointerEvent): void {
    if (this.mutePointer !== null || event.button !== 0) return;
    event.preventDefault();
    this.mutePointer = event.pointerId;
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    this.audio.setMuted(true);
  }

  endMute(event: PointerEvent): void {
    if (event.pointerId === this.mutePointer) this.releaseMute();
  }

  releaseMute(): void {
    this.mutePointer = null;
    this.audio.setMuted(false);
  }

  muteKey(event: KeyboardEvent, held: boolean): void {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault();
    this.audio.setMuted(held);
  }

  ngOnDestroy(): void {
    this.releaseMute();
  }
  protected readonly audio = inject(AudioService);
  protected readonly cues = inject(CueService);
  protected readonly preferences = inject(PreferencesService);
  protected readonly analysis = inject(TrackAnalysisService);
  protected readonly formatTime = formatTime;
  protected readonly formatLoopTime = formatLoopTime;
  protected readonly loopSizeLabel = loopSizeLabel;
  protected readonly showRemaining = signal(false);
  protected readonly endTimeText = computed(() => this.showRemaining()
    ? formatRemainingTime(this.audio.duration(), this.audio.playhead()) : this.audio.durationText());
  protected readonly bitrateText = computed(() => formatBitrate(this.audio.fileInfo().bitrate));
  protected readonly loopLabel = computed(() => loopSizeLabel(this.audio.activeLoopBeats() ?? this.preferences.loopBeats()));
  protected readonly loopIndex = computed(() => LOOP_BEAT_SIZES.indexOf(this.preferences.loopBeats()));
  protected readonly lastLoopIndex = LOOP_BEAT_SIZES.length - 1;
  protected readonly transportColumns = computed(() =>
    2 + Number(this.preferences.showMute()) + Number(this.preferences.showReverse()) + Number(this.preferences.showLoop()));

  protected changeLoopSize(direction: -1 | 1): void {
    const beats = LOOP_BEAT_SIZES[this.loopIndex() + direction];
    if (beats === undefined) return;
    if (this.audio.resizeRegionLoop(this.analysis.analysis()?.bpm, beats)) this.preferences.setLoopBeats(beats);
  }

  togglePlay(): void {
    try {
      this.audio.togglePlayback();
    } catch {
      // browser blocked audio — trackStatus is set inside the service
    }
  }

  activateCue(index: number): void {
    this.cues.onPointerUp();
    this.cues.press(index);
  }
}
