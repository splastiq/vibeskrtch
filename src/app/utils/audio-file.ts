const AUDIO_EXTENSIONS = [
  'mp3', 'flac', 'wav', 'wave', 'ape', 'aif', 'aiff', 'aifc',
  'm4a', 'aac', 'alac', 'ogg', 'oga', 'opus', 'caf', 'weba',
];

export const AUDIO_FILE_EXTENSIONS = AUDIO_EXTENSIONS.map(extension => '.' + extension).join(',');

export function isAudioFile(file: Pick<File, 'type' | 'name'>): boolean {
  const type = file.type.toLowerCase();
  if (type.startsWith('audio/')) return true;
  if (type.startsWith('image/') || type.startsWith('video/')) return false;
  const extension = /\.([^.]+)$/.exec(file.name.toLowerCase())?.[1];
  return extension !== undefined && AUDIO_EXTENSIONS.includes(extension);
}
