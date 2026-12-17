// @vitest-environment jsdom
import '@angular/compiler';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import { AudioService } from './audio.service';
import { TrackStorageService } from './track-storage.service';
import { PreferencesService } from './preferences.service';
import { extractTrackMetadata } from './artwork.helpers';
import { EMPTY_METADATA, TrackMetadata } from './artwork.core';

vi.mock('./artwork.helpers', () => ({ extractTrackMetadata: vi.fn() }));
TestBed.initTestEnvironment(BrowserTestingModule, platformBrowserTesting());

function file(name: string): File {
  return { name, size: 20, lastModified: 1, arrayBuffer: async () => new ArrayBuffer(8) } as File;
}
function buffer(): AudioBuffer {
  return { duration: 10, sampleRate: 44100, length: 441000, numberOfChannels: 1,
    getChannelData: () => new Float32Array(10) } as unknown as AudioBuffer;
}
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(done => { resolve = done; });
  return { promise, resolve };
}
async function settle() { for (let i = 0; i < 10; i++) await Promise.resolve(); }

describe('track preparation readiness', () => {
  let audio: AudioService;
  let storedTrack: ReturnType<typeof deferred<File | null>>;
  beforeEach(() => {
    storedTrack = deferred<File | null>();
    vi.stubGlobal('requestAnimationFrame', () => 1);
    vi.stubGlobal('cancelAnimationFrame', () => {});
    vi.stubGlobal('OfflineAudioContext', class { async decodeAudioData() { return buffer(); } });
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:cover');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    vi.mocked(extractTrackMetadata).mockResolvedValue(EMPTY_METADATA);
    TestBed.configureTestingModule({ providers: [
      AudioService,
      { provide: TrackStorageService, useValue: { read: () => storedTrack.promise, save: vi.fn() } },
      { provide: PreferencesService, useValue: { pitchRange: signal(8), realisticMotor: signal(false) } },
    ] });
    audio = TestBed.inject(AudioService);
  });
  afterEach(() => {
    TestBed.resetTestingModule();
    vi.restoreAllMocks(); vi.unstubAllGlobals();
  });

  it('sends transport and scratch changes without animation frames and coalesces rapid moves', async () => {
    await audio.loadTrack(file('loop.mp3'));
    audio.finishWaveformPreparation(audio.buffer()!);
    vi.spyOn(audio, 'unlockAudioSync').mockImplementation(() => {});
    const now = vi.spyOn(performance, 'now').mockReturnValue(100);
    const postMessage = vi.fn();
    Object.assign(audio, {
      worklet: { port: { postMessage, close: vi.fn() }, disconnect: vi.fn() },
      workletBuffer: audio.buffer(),
    });
    const latest = () => postMessage.mock.calls.at(-1)![0].control;
    audio.togglePlayback();
    expect(latest().playing).toBe(true);
    audio.toggleReverse();
    expect(latest().targetSpeed).toBe(-1);
    audio.togglePlayback();
    expect(latest().playing).toBe(false);
    audio.seekTo(2);
    expect(latest().seek).toBe(2);
    expect(audio.beginDrag(1, 0, 100)).toBe(true);
    expect(latest().dragging).toBe(true);
    audio.updateDrag(1, 0.1, 100);
    const first = latest();
    expect(first.seek).toBeGreaterThan(2);
    for (let i = 1; i <= 30; i++) {
      now.mockReturnValue(100 + i * 16);
      audio.updateDrag(1, 0.1 + i * 0.01, 100);
    }
    expect(latest()).toBe(first);
    audio.endDrag(1);
    expect(latest().dragging).toBe(false);
    expect(latest().seek).toBeGreaterThan(first.seek);
  });

  it('sends the newest scratch position after worklet acknowledgement', async () => {
    await audio.loadTrack(file('loop.mp3'));
    audio.finishWaveformPreparation(audio.buffer()!);
    const postMessage = vi.fn();
    Object.assign(audio, {
      worklet: { port: { postMessage, close: vi.fn() }, disconnect: vi.fn() },
      workletBuffer: audio.buffer(),
    });
    const transport = audio as unknown as {
      acknowledgeScratch(revision: number): void;
      frameLoop(time: number): void;
    };
    audio.seekTo(2);
    audio.beginDrag(1, 0, 100);
    audio.updateDrag(1, 0.1, 100);
    const first = postMessage.mock.calls.at(-1)![0].control;
    audio.updateDrag(1, 0.2, 100);
    audio.updateDrag(1, 0.3, 100);
    transport.acknowledgeScratch(first.revision - 1);
    transport.frameLoop(16);
    expect(postMessage.mock.calls.at(-1)![0].control).toBe(first);
    transport.acknowledgeScratch(first.revision);
    transport.frameLoop(32);
    expect(postMessage.mock.calls.at(-1)![0].control.seek).toBeCloseTo(2 + (first.seek - 2) * 3);
  });

  it('cuts output on pause and scratch release without waiting for the renderer', async () => {
    await audio.loadTrack(file('loop.mp3'));
    audio.finishWaveformPreparation(audio.buffer()!);
    vi.spyOn(audio, 'unlockAudioSync').mockImplementation(() => {});
    const gain = { cancelScheduledValues: vi.fn(), setTargetAtTime: vi.fn() };
    const state = (audio as unknown as { _s: object })._s;
    Object.assign(state, {
      audioContext: { currentTime: 2, sampleRate: 44100, close: vi.fn().mockResolvedValue(undefined) },
      masterGain: { gain },
    });
    audio.togglePlayback();
    expect(gain.setTargetAtTime).toHaveBeenLastCalledWith(1, 2, 0.003);
    audio.togglePlayback();
    expect(gain.setTargetAtTime).toHaveBeenLastCalledWith(0, 2, 0.003);
    audio.beginDrag(1, 0, 100);
    expect(gain.setTargetAtTime).toHaveBeenLastCalledWith(1, 2, 0.003);
    audio.endDrag(1);
    expect(gain.setTargetAtTime).toHaveBeenLastCalledWith(0, 2, 0.003);
    audio.setMuted(false);
    expect(gain.setTargetAtTime).toHaveBeenLastCalledWith(0, 2, 0.003);
  });

  it('keeps the audio context running after scratch release while the player is visible', async () => {
    vi.useFakeTimers();
    try {
      const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
      await audio.loadTrack(file('loop.mp3'));
      audio.finishWaveformPreparation(audio.buffer()!);
      const suspend = vi.fn().mockResolvedValue(undefined);
      Object.assign((audio as unknown as { _s: object })._s, {
        audioContext: { state: 'running', suspend, close: vi.fn().mockResolvedValue(undefined) },
      });

      expect(audio.beginDrag(1, 0, 100)).toBe(true);
      audio.updateDrag(1, 0.25, 100);
      audio.endDrag(1);
      vi.advanceTimersByTime(120_000);
      expect(suspend).not.toHaveBeenCalled();

      hidden.mockReturnValue(true);
      document.dispatchEvent(new Event('visibilitychange'));
      vi.advanceTimersByTime(100);
      hidden.mockReturnValue(false);
      document.dispatchEvent(new Event('visibilitychange'));
      vi.advanceTimersByTime(1000);
      expect(suspend).not.toHaveBeenCalled();

      hidden.mockReturnValue(true);
      document.dispatchEvent(new Event('visibilitychange'));
      vi.advanceTimersByTime(1000);
      expect(suspend).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('does not enable playback until decoding, metadata and waveform are ready', async () => {
    const metadata = deferred<TrackMetadata>();
    vi.mocked(extractTrackMetadata).mockReturnValueOnce(metadata.promise);
    const loading = audio.loadTrack(file('one.mp3'));
    await settle();
    expect(audio.buffer()).not.toBeNull();
    expect(audio.trackReady()).toBe(false);
    audio.finishWaveformPreparation(audio.buffer()!);
    expect(audio.trackReady()).toBe(false);
    metadata.resolve(EMPTY_METADATA);
    await loading;
    expect(audio.trackReady()).toBe(true);
  });

  it('restores tags from a byte snapshot without rereading the stored file after decoding', async () => {
    const bytes = new ArrayBuffer(8);
    const read = vi.fn().mockResolvedValueOnce(bytes).mockRejectedValue(new Error('Stored file cannot be reread'));
    const restored = { ...file('last.mp3'), type: 'audio/mpeg', arrayBuffer: read } as File;
    vi.spyOn(OfflineAudioContext.prototype, 'decodeAudioData').mockImplementation(async (input) => {
      structuredClone(input, { transfer: [input] });
      return buffer();
    });
    vi.mocked(extractTrackMetadata).mockResolvedValueOnce({ ...EMPTY_METADATA,
      title: 'Saved title', artist: 'Saved artist', displayName: 'Saved artist - Saved title', format: 'MP3', bitrate: 320000 });
    storedTrack.resolve(restored);
    await settle();
    expect(read).toHaveBeenCalledTimes(1);
    const snapshot = vi.mocked(extractTrackMetadata).mock.calls[0][0];
    expect(snapshot).not.toBe(restored);
    expect(snapshot.size).toBe(8);
    expect(snapshot.type).toBe('audio/mpeg');
    expect(bytes.byteLength).toBe(0);
    expect(audio.trackTitle()).toBe('Saved title');
    expect(audio.trackArtist()).toBe('Saved artist');
    expect(audio.fileInfo()).toEqual({ format: 'MP3', bitrate: 320000 });
    expect(TestBed.inject(TrackStorageService).save).toHaveBeenCalledWith(snapshot);
  });

  it('waits for the matching artwork decode but ignores stale image events', async () => {
    vi.mocked(extractTrackMetadata).mockResolvedValueOnce({ ...EMPTY_METADATA, artwork: new Blob(['cover']) });
    await audio.loadTrack(file('cover.mp3'));
    audio.finishWaveformPreparation(audio.buffer()!);
    expect(audio.trackReady()).toBe(false);
    audio.finishArtwork('blob:previous-cover');
    expect(audio.trackReady()).toBe(false);
    audio.finishArtwork('blob:cover');
    expect(audio.trackReady()).toBe(true);
  });

  it('clears technical info when replacing a track with one without metadata', async () => {
    vi.mocked(extractTrackMetadata).mockResolvedValueOnce({ ...EMPTY_METADATA, format: 'MP3', bitrate: 320000 });
    await audio.loadTrack(file('tagged.mp3'));
    expect(audio.fileInfo()).toEqual({ format: 'MP3', bitrate: 320000 });
    const loading = audio.loadTrack(file('unknown.bin'));
    expect(audio.fileInfo()).toEqual({ format: null, bitrate: null });
    await loading;
    expect(audio.fileInfo()).toEqual({ format: null, bitrate: null });
  });

  it('does not let previous track completion clear new loading states', async () => {
    const metadata = deferred<TrackMetadata>();
    vi.mocked(extractTrackMetadata).mockReturnValueOnce(metadata.promise);
    const first = audio.loadTrack(file('first.mp3'));
    await settle();
    const previous = audio.buffer()!;
    await audio.loadTrack(file('second.mp3'));
    audio.finishWaveformPreparation(previous);
    expect(audio.waveformLoading()).toBe(true);
    metadata.resolve({ ...EMPTY_METADATA, title: 'Stale title', displayName: 'Stale title' });
    await first;
    expect(audio.trackTitle()).toBe('second.mp3');
    audio.finishWaveformPreparation(audio.buffer()!);
    expect(audio.trackReady()).toBe(true);
  });

  it('resizes an active loop from its original start and preserves it when enlargement fails', async () => {
    await audio.loadTrack(file('loop.mp3'));
    audio.seekTo(8);
    audio.toggleRegionLoop(120, 2);
    expect(audio.activeLoop()).toEqual({ start: 8, end: 9 });
    expect(audio.resizeRegionLoop(120, 32)).toBe(false);
    expect(audio.activeLoop()).toEqual({ start: 8, end: 9 });
    expect(audio.activeLoopBeats()).toBe(2);
    expect(audio.resizeRegionLoop(120, 1 / 8)).toBe(true);
    expect(audio.activeLoop()).toEqual({ start: 8, end: 8.0625 });
    expect(audio.activeLoopBeats()).toBe(1 / 8);
  });

  it('recalls exact saved loop boundaries without requiring BPM and rejects invalid regions', async () => {
    await audio.loadTrack(file('loop.mp3'));
    expect(audio.recallRegionLoop({ start: 2.25, end: 4.25 }, 4)).toBe(true);
    expect(audio.currentPlayhead()).toBe(2.25);
    expect(audio.activeLoop()).toEqual({ start: 2.25, end: 4.25 });
    expect(audio.activeLoopBeats()).toBe(4);
    expect(audio.recallRegionLoop({ start: 9, end: 11 }, 4)).toBe(false);
    expect(audio.recallRegionLoop({ start: 4, end: 2 }, 4)).toBe(false);
    expect(audio.activeLoop()).toEqual({ start: 2.25, end: 4.25 });
    expect(audio.currentPlayhead()).toBe(2.25);
  });
});
