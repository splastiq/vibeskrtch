// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { PreferencesService } from './preferences.service';

let preferences: PreferencesService;
beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
  preferences = new PreferencesService();
});
afterEach(() => { preferences.ngOnDestroy(); vi.unstubAllGlobals(); });
it('defaults to four transport buttons and label pitch bend', () => {
  expect(preferences.showCues()).toBe(false);
  expect(preferences.showMute()).toBe(false);
  expect(preferences.showReverse()).toBe(true);
  expect(preferences.showLoop()).toBe(true);
  expect(preferences.loopBeats()).toBe(4);
  expect(preferences.pitchBendMode()).toBe('label');
  expect(preferences.showSticker()).toBe(false);
  expect(preferences.coloredWaveform()).toBe(false);
});
it('preserves explicitly enabled sticker and colored waveform on restart', () => {
  preferences.toggleSticker();
  preferences.toggleColoredWaveform();
  const restored = new PreferencesService();
  expect(restored.showSticker()).toBe(true);
  expect(restored.coloredWaveform()).toBe(true);
  restored.ngOnDestroy();
});
it('persists fractional loop lengths and rejects unsupported values', () => {
  preferences.setLoopBeats(1 / 8);
  preferences.setLoopBeats(3);
  expect(preferences.loopBeats()).toBe(1 / 8);
  expect(localStorage.getItem('vinyl-way-loop-beats')).toBe('0.125');
  const restored = new PreferencesService();
  expect(restored.loopBeats()).toBe(1 / 8);
  restored.ngOnDestroy();
});
it('remembers CUE visibility and the mutually exclusive pitch bend mode', () => {
  preferences.toggleCues();
  preferences.setPitchBendMode('buttons');
  const restored = new PreferencesService();
  expect(restored.showCues()).toBe(true);
  expect(restored.pitchBendMode()).toBe('buttons');
  restored.ngOnDestroy();
});
it('updates shared accent variables and persists the color', () => {
  preferences.setAccent('blue');
  expect(preferences.accentColor()).toBe('#409cff');
  expect(document.documentElement.style.getPropertyValue('--accent')).toBe('#409cff');
  expect(localStorage.getItem('vinyl-way-accent')).toBe('blue');
});
it('remembers mute and reverse button visibility independently', () => {
  preferences.toggleMuteButton(); preferences.toggleReverseButton();
  expect(preferences.showMute()).toBe(true); expect(preferences.showReverse()).toBe(false);
  expect(localStorage.getItem('vinyl-way-mute')).toBe('visible');
});
it('hides Tap BPM by default and remembers its visibility', () => {
  expect(preferences.showTapBpm()).toBe(false);
  preferences.toggleTapBpm();
  const restored = new PreferencesService();
  expect(restored.showTapBpm()).toBe(true);
  restored.toggleTapBpm();
  expect(localStorage.getItem('vinyl-way-tap-bpm')).toBe('hidden');
  restored.ngOnDestroy();
});
