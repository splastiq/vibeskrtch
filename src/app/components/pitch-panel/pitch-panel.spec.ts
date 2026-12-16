// @vitest-environment jsdom
import '@angular/compiler';
import { computed, ElementRef, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AudioService } from '../../services/audio.service';
import { PitchPanelComponent } from './pitch-panel';

TestBed.initTestEnvironment(BrowserTestingModule, platformBrowserTesting());

const pitch = signal(0);
const audio = {
  pitchRange: signal(8),
  pitchThumbTop: computed(() => (pitch() + 8) * 100 / 16),
  setPitchPercent: (value: number) => pitch.set(Math.max(-8, Math.min(8, value))),
};
let panel: PitchPanelComponent;
let track: HTMLElement;
let thumb: HTMLElement;

function pointer(type: string, x: number, element = track): void {
  const event = { type, pointerId: 1, button: 0, target: element, clientX: x, clientY: 0 } as PointerEvent;
  if (type === 'pointerdown') panel.onPitchDown(event);
  else if (type === 'pointermove') panel.onPitchMove(event);
  else panel.onPitchUp(event);
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
  pitch.set(0);
  TestBed.configureTestingModule({ providers: [{ provide: AudioService, useValue: audio }] });
  panel = TestBed.runInInjectionContext(() => new PitchPanelComponent());
  track = document.createElement('div');
  thumb = track.appendChild(document.createElement('span'));
  Object.assign(panel, { layout: () => 'bottom', trackRef: new ElementRef(track), thumbRef: new ElementRef(thumb) });
  track.getBoundingClientRect = () => new DOMRect(10, 0, 100, 24);
  track.setPointerCapture = vi.fn();
  track.hasPointerCapture = () => false;
});

afterEach(() => {
  panel.ngOnDestroy();
  TestBed.resetTestingModule();
  vi.useRealTimers();
});

it('glides only until release and leaves the pitch where it stopped', () => {
  pointer('pointerdown', 110);
  expect(pitch()).toBe(0);
  vi.advanceTimersByTime(160);
  const stopped = pitch();
  expect(stopped).toBeGreaterThan(0);
  expect(stopped).toBeLessThan(8);
  pointer('pointerup', 110);
  vi.advanceTimersByTime(600);
  expect(pitch()).toBe(stopped);
});

it('stops at the touch target even if the pointer stays down', () => {
  pointer('pointerdown', 35);
  vi.advanceTimersByTime(960);
  expect(pitch()).toBeGreaterThan(-4);
  vi.advanceTimersByTime(1740);
  expect(pitch()).toBe(-4);
});

it('cancels the glide if pointer capture is lost', () => {
  pointer('pointerdown', 110);
  vi.advanceTimersByTime(80);
  const stopped = pitch();
  pointer('lostpointercapture', 110);
  vi.advanceTimersByTime(600);
  expect(pitch()).toBe(stopped);
});

it('drags the thumb directly without snapping its center to the pointer', () => {
  pointer('pointerdown', 65, thumb);
  expect(pitch()).toBe(0);
  pointer('pointermove', 90);
  expect(pitch()).toBeCloseTo(4);
});

it('resets pitch only when both taps start on the thumb', () => {
  pitch.set(4);
  const tap = (element: HTMLElement) => {
    pointer('pointerdown', 85, element);
    pointer('pointerup', 85);
    vi.advanceTimersByTime(100);
  };
  tap(track);
  tap(track);
  tap(thumb);
  expect(pitch()).toBe(4);
  tap(thumb);
  expect(pitch()).toBe(0);
});
