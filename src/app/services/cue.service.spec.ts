// @vitest-environment jsdom
import '@angular/compiler';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import { AudioService } from './audio.service';
import { PreferencesService } from './preferences.service';
import { CueService } from './cue.service';
import { LoopRegion } from './loop.helpers';

TestBed.initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
const records = new Map<string, unknown>();
let reads: (() => void)[];
let delayReads: boolean;
let cues: CueService;
let audio: {
  trackId: ReturnType<typeof signal<string | null>>;
  buffer: ReturnType<typeof signal<object | null>>;
  activeLoop: ReturnType<typeof signal<LoopRegion | null>>;
  activeLoopBeats: ReturnType<typeof signal<number | null>>;
  currentPlayhead: ReturnType<typeof vi.fn>;
  seekTo: ReturnType<typeof vi.fn>;
  recallRegionLoop: ReturnType<typeof vi.fn>;
};
const setLoopBeats = vi.fn();
async function settle() { for (let i = 0; i < 30; i++) await Promise.resolve(); }

beforeEach(() => {
  records.clear(); reads = []; delayReads = false;
  vi.useFakeTimers();
  const db = { transaction: () => {
    const tx = { oncomplete: null as (() => void) | null, objectStore: () => ({
      get: (id: string) => {
        const request = { result: records.get(id), onsuccess: null as (() => void) | null };
        const complete = () => request.onsuccess?.();
        if (delayReads) reads.push(complete); else void Promise.resolve().then(complete);
        return request;
      },
      put: (record: { trackId: string; times: unknown }) => {
        records.set(record.trackId, structuredClone(record));
        void Promise.resolve().then(() => tx.oncomplete?.());
      },
    }) };
    return tx;
  } };
  vi.stubGlobal('indexedDB', { open: () => {
    const request = { result: db, onsuccess: null as (() => void) | null };
    void Promise.resolve().then(() => request.onsuccess?.());
    return request;
  } });
  audio = { trackId: signal<string | null>(null), buffer: signal<object | null>({}),
    activeLoop: signal<LoopRegion | null>(null), activeLoopBeats: signal<number | null>(null),
    currentPlayhead: vi.fn(() => 12.25), seekTo: vi.fn(), recallRegionLoop: vi.fn(() => true) };
  setLoopBeats.mockClear();
  TestBed.configureTestingModule({ providers: [CueService,
    { provide: AudioService, useValue: audio },
    { provide: PreferencesService, useValue: { cueCount: signal(4), setLoopBeats } },
  ] });
  cues = TestBed.inject(CueService);
  TestBed.tick();
});

afterEach(() => {
  TestBed.resetTestingModule();
  vi.useRealTimers(); vi.unstubAllGlobals();
});

it('saves active loops in empty slots without moving the playhead, then recalls them', async () => {
  audio.trackId.set('track'); TestBed.tick(); await settle();
  audio.activeLoop.set({ start: 10, end: 12 }); audio.activeLoopBeats.set(4);
  cues.press(3);
  expect(cues.loopAt(3)).toEqual({ type: 'loop', start: 10, end: 12, beats: 4 });
  expect(cues.times()[3]).toBe(10);
  expect(audio.seekTo).not.toHaveBeenCalled();
  audio.activeLoop.set(null); audio.activeLoopBeats.set(null);
  cues.press(3);
  expect(audio.recallRegionLoop).toHaveBeenCalledWith({ type: 'loop', start: 10, end: 12, beats: 4 }, 4);
  expect(setLoopBeats).toHaveBeenCalledWith(4);
  await settle();
  expect(records.get('track')).toMatchObject({ times: [null, null, null, { type: 'loop', start: 10, end: 12, beats: 4 }, null, null, null, null] });
});

it('clears a loop with a long hold and suppresses the subsequent release action', () => {
  audio.activeLoop.set({ start: 8, end: 8.0625 }); audio.activeLoopBeats.set(1 / 8);
  cues.press(3);
  cues.onPointerDown(3); vi.advanceTimersByTime(550); cues.onPointerUp(); cues.press(3);
  expect(cues.loopAt(3)).toBeNull();
  expect(cues.times()[3]).toBeNull();
  expect(audio.recallRegionLoop).not.toHaveBeenCalled();
});

it('restores legacy points and loops from storage and leaves occupied point slots unchanged', async () => {
  records.set('track', { trackId: 'track', times: [3.5, { type: 'loop', start: 8, end: 10, beats: 4 }] });
  audio.trackId.set('track'); TestBed.tick(); await settle();
  expect(cues.times().slice(0, 2)).toEqual([3.5, 8]);
  expect(cues.loopAt(1)).toMatchObject({ start: 8, end: 10, beats: 4 });
  audio.activeLoop.set({ start: 12, end: 14 }); audio.activeLoopBeats.set(4);
  cues.press(0);
  expect(audio.seekTo).toHaveBeenCalledWith(3.5);
  expect(cues.loopAt(0)).toBeNull();
});

it('does not overwrite a newly saved slot when an older database read finishes', async () => {
  delayReads = true;
  audio.trackId.set('track'); TestBed.tick(); await settle();
  cues.press(0);
  reads.forEach(complete => complete()); await settle();
  expect(cues.times()[0]).toBe(12.25);
});

it('does not update selected loop length when recall is rejected', () => {
  audio.activeLoop.set({ start: 10, end: 12 }); audio.activeLoopBeats.set(4);
  cues.press(0);
  audio.recallRegionLoop.mockReturnValue(false);
  cues.press(0);
  expect(setLoopBeats).not.toHaveBeenCalled();
});

it('persists deletion after a queued loop save without resurrecting the slot', async () => {
  audio.trackId.set('track'); TestBed.tick(); await settle();
  audio.activeLoop.set({ start: 8, end: 10 }); audio.activeLoopBeats.set(4);
  cues.press(3);
  cues.onPointerDown(3); vi.advanceTimersByTime(550); cues.onPointerUp(); cues.press(3);
  await settle();
  expect(records.get('track')).toEqual({ trackId: 'track', times: Array(8).fill(null) });
});
