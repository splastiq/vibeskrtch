import { describe, expect, it } from 'vitest';
import { AUDIO_FILE_EXTENSIONS, isAudioFile } from './audio-file';

describe('audio file validation', () => {
  it('accepts audio MIME types and files without an extension', () => {
    expect(isAudioFile({ name: 'track', type: 'audio/mpeg' })).toBe(true);
  });
  it.each(AUDIO_FILE_EXTENSIONS.split(',').map(extension => 'track' + extension))('accepts %s without MIME metadata', name => {
    expect(isAudioFile({ name, type: '' })).toBe(true);
  });
  it('accepts uppercase extensions and generic file provider MIME types', () => {
    expect(isAudioFile({ name: 'track.APE', type: 'application/octet-stream' })).toBe(true);
  });
  it.each(['cover.png', 'document.pdf', 'clip.mp4', 'clip.webm', 'folder', 'track.mp3.exe'])('rejects %s', name => {
    expect(isAudioFile({ name, type: '' })).toBe(false);
  });
  it.each(['image/png', 'video/mp4'])('rejects %s even with an audio extension', type => {
    expect(isAudioFile({ name: 'track.mp3', type })).toBe(false);
  });
});
