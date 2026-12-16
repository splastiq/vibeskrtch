export interface LoopRegion { start: number; end: number }
export const LOOP_BEAT_SIZES = [1 / 8, 1 / 4, 1 / 2, 1, 2, 4, 8, 16, 32] as const;
export type LoopBeats = typeof LOOP_BEAT_SIZES[number];

export function loopSizeLabel(beats: number): string {
  return beats < 1 ? `1/${1 / beats}` : String(beats);
}

export function createLoopRegion(start: number, duration: number, bpm: number, beats: number): LoopRegion | null {
  if (![start, duration, bpm, beats].every(Number.isFinite) || start < 0 || bpm <= 0 ||
      !LOOP_BEAT_SIZES.some(size => size === beats)) return null;
  const end = start + beats * 60 / bpm;
  return end <= duration ? { start, end } : null;
}

export function wrapLoopPosition(position: number, region: LoopRegion, direction: number): number {
  const length = region.end - region.start;
  const wrapped = region.start + ((position - region.start) % length + length) % length;
  return direction < 0 && wrapped === region.start ? region.end : wrapped;
}
