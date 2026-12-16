import { expect, it } from 'vitest';
import { formatBitrate, formatRemainingTime, formatLoopTime } from './format.utils';

it('formats remaining source time with a minus sign and rounds up partial seconds', () => {
  expect(formatRemainingTime(188.4, 60)).toBe('-2:09');
  expect(formatRemainingTime(22, 21.9)).toBe('-0:01');
  expect(formatRemainingTime(22, 22)).toBe('-0:00');
  expect(formatRemainingTime(22, 25)).toBe('-0:00');
});

it('displays encoded bitrate in decimal kbps and omits unavailable values', () => {
  expect(formatBitrate(320000)).toBe('320 kbps');
  expect(formatBitrate(192450)).toBe('192 kbps');
  for (const value of [null, 0, -1, NaN, Infinity]) expect(formatBitrate(value)).toBeNull();
});

it('distinguishes short loop boundaries and handles rounding into the next minute', () => {
  expect(formatLoopTime(8)).toBe('0:08.00');
  expect(formatLoopTime(8.0625)).toBe('0:08.06');
  expect(formatLoopTime(59.999)).toBe('1:00.00');
});
