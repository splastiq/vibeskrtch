import '@angular/compiler';
import { expect, it } from 'vitest';
import { TapBpmComponent } from './tap-bpm';

it('measures tempo from tap intervals and smooths uneven taps', () => {
  const button = new TapBpmComponent();
  button['tap'](0);
  expect(button['bpm']()).toBeNull();
  button['tap'](480);
  expect(button['bpm']()).toBe(125);
  button['tap'](1000);
  expect(button['bpm']()).toBe(120);
});

it('starts a new measurement after a long pause', () => {
  const button = new TapBpmComponent();
  [0, 500, 3000].forEach(time => button['tap'](time));
  expect(button['bpm']()).toBeNull();
  button['tap'](3750);
  expect(button['bpm']()).toBe(80);
});

it('uses only the five most recent intervals', () => {
  const button = new TapBpmComponent();
  [0, 750, 1250, 1750, 2250, 2750, 3250].forEach(time => button['tap'](time));
  expect(button['bpm']()).toBe(120);
});
