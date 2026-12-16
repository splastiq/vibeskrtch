import { expect, it, vi } from 'vitest';
import { parseTrackMetadata } from './artwork.core';

const { parseBuffer } = vi.hoisted(() => ({ parseBuffer: vi.fn() }));
vi.mock('music-metadata', () => ({ parseBuffer, parseBlob: vi.fn(), selectCover: () => undefined }));

it('extracts file format and bitrate even when tags and artwork are absent', async () => {
  parseBuffer.mockResolvedValueOnce({ common: {}, format: { container: 'MPEG', codec: 'MPEG 1 Layer 3', bitrate: 320000 } });
  const result = await parseTrackMetadata(new Uint8Array(8), 'audio/mpeg');
  expect(result).toMatchObject({ format: 'MP3', bitrate: 320000, title: null, artwork: null });
});

it('preserves container names and does not invent an unknown bitrate', async () => {
  parseBuffer.mockResolvedValueOnce({ common: {}, format: { container: 'FLAC', bitrate: NaN } });
  expect(await parseTrackMetadata(new Uint8Array(8))).toMatchObject({ format: 'FLAC', bitrate: null });
});
