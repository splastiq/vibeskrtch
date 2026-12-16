export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

export function formatRemainingTime(duration: number, position: number): string {
  return `-${formatTime(Math.max(0, Math.ceil(duration - position)))}`;
}

export function formatLoopTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00.00';
  const hundredths = Math.round(seconds * 100);
  return `${formatTime(Math.floor(hundredths / 100))}.${String(hundredths % 100).padStart(2, '0')}`;
}

export function formatBitrate(bitrate: number | null): string | null {
  return bitrate !== null && Number.isFinite(bitrate) && bitrate > 0
    ? `${Math.round(bitrate / 1000)} kbps` : null;
}
