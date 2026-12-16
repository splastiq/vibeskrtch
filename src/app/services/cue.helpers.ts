import { LOOP_BEAT_SIZES } from './loop.helpers';

export const CUE_COUNT = 8;
export interface LoopCue { type: 'loop'; start: number; end: number; beats: number }
export type CueSlot = number | LoopCue | null;

/** Old records contain numeric timestamps; new records may also contain loops. */
export function normalizeCueSlots(value: unknown): CueSlot[] {
  return Array.from({ length: CUE_COUNT }, (_, index) => {
    const slot = Array.isArray(value) ? value[index] : null;
    if (typeof slot === 'number' && Number.isFinite(slot) && slot >= 0) return slot;
    if (slot && typeof slot === 'object' && slot.type === 'loop' &&
        Number.isFinite(slot.start) && slot.start >= 0 && Number.isFinite(slot.end) &&
        slot.end > slot.start && LOOP_BEAT_SIZES.some(beats => beats === slot.beats)) {
      return { type: 'loop', start: slot.start, end: slot.end, beats: slot.beats };
    }
    return null;
  });
}
