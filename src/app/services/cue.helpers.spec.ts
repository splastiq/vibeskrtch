import { expect, it } from 'vitest';
import { normalizeCueSlots } from './cue.helpers';

it('restores legacy numeric CUEs alongside saved fractional loops', () => {
  const loop = { type: 'loop', start: 8, end: 8.0625, beats: 1 / 8 };
  expect(normalizeCueSlots([0, 12.5, null, loop])).toEqual([0, 12.5, null, loop, null, null, null, null]);
});

it('discards corrupt stored slots instead of creating invalid loops', () => {
  expect(normalizeCueSlots([NaN, -1, { type: 'loop', start: 2, end: 1, beats: 4 },
    { type: 'loop', start: 1, end: Infinity, beats: 4 }, { type: 'loop', start: 0, end: 1, beats: 3 }])).toEqual(Array(8).fill(null));
  expect(normalizeCueSlots({})).toEqual(Array(8).fill(null));
});
