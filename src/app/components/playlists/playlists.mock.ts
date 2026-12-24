export interface MockTrack {
  id: number;
  title: string;
  artist: string;
  album: string;
  duration: string;
  folder: string;
  filename: string;
  cover: string;
}

export interface MockPlaylist {
  id: number;
  name: string;
  trackIds: number[];
}

export const MOCK_TRACKS: readonly MockTrack[] = [
  { id: 1, title: 'Brake Check', artist: 'Copper Tape', album: 'Cut Tests Vol. 1', duration: '0:48', folder: 'Scratch Tools', filename: '01-brake-check.wav', cover: '#b65330' },
  { id: 2, title: 'Needle Talk', artist: 'Copper Tape', album: 'Cut Tests Vol. 1', duration: '1:16', folder: 'Scratch Tools', filename: '02-needle-talk.wav', cover: '#91613a' },
  { id: 3, title: 'One More Cut', artist: 'Pocket Relay', album: 'Fader Notes', duration: '2:04', folder: 'Scratch Tools', filename: 'one-more-cut.flac', cover: '#416975' },
  { id: 4, title: 'Signal Bounce', artist: 'Room Echo', album: 'Late Transport', duration: '3:24', folder: 'Breaks', filename: 'signal-bounce.flac', cover: '#62549a' },
  { id: 5, title: 'Underpass', artist: 'Room Echo', album: 'Late Transport', duration: '4:07', folder: 'Breaks', filename: 'underpass.flac', cover: '#397460' },
  { id: 6, title: 'Soft Start', artist: 'Pocket Relay', album: 'Fader Notes', duration: '3:32', folder: 'Breaks', filename: 'soft-start.mp3', cover: '#416975' },
  { id: 7, title: 'Orange Hour', artist: 'The Side Room', album: 'Low Light', duration: '3:53', folder: 'Warmup', filename: 'orange-hour.mp3', cover: '#a54e68' },
  { id: 8, title: 'After the Turn', artist: 'The Side Room', album: 'Low Light', duration: '4:11', folder: 'Warmup', filename: 'after-the-turn.mp3', cover: '#386b83' },
];

export const MOCK_PLAYLISTS: readonly MockPlaylist[] = [
  { id: 1, name: 'Scratch practice', trackIds: [1, 2, 3, 4] },
  { id: 2, name: 'Breaks', trackIds: [4, 5, 6] },
  { id: 3, name: 'Warmup', trackIds: [7, 8] },
];
