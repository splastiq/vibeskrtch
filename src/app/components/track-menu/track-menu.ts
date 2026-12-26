import { ChangeDetectionStrategy, Component, inject, output, signal } from '@angular/core';
import { AudioService } from '../../services/audio.service';
import { PointerActionDirective } from '../../directives/pointer-action.directive';
import { AUDIO_FILE_EXTENSIONS, isAudioFile } from '../../utils/audio-file';

@Component({
  selector: 'app-track-menu',
  templateUrl: './track-menu.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PointerActionDirective],
  host: { class: 'contents', '(document:keydown.escape)': 'closed.emit()' },
})
export class TrackMenuComponent {
  readonly closed = output<void>();
  private readonly audio = inject(AudioService);
  protected readonly importError = signal('');
  // iOS WebKit treats audio/* as video, opening the camera and photo menu.
  protected readonly fileAccept = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    ? AUDIO_FILE_EXTENSIONS
    : `audio/*,${AUDIO_FILE_EXTENSIONS}`;

  protected async onFileChange(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    if (!isAudioFile(file)) {
      input.value = '';
      this.importError.set('Choose an audio file, such as MP3, FLAC, WAV, AIFF or M4A.');
      return;
    }
    this.audio.unlockAudioSync();
    this.closed.emit();
    await this.audio.loadTrack(file);
  }

  protected async loadDemo(): Promise<void> {
    this.audio.unlockAudioSync();
    this.closed.emit();
    await this.audio.loadDemoTrack();
  }
}
