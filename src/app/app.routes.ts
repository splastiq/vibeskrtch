import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', title: 'VIBESKRTCH', loadComponent: () => import('./components/player/player').then(m => m.PlayerComponent) },
  { path: 'playlists', title: 'Playlists | VIBESKRTCH', loadComponent: () => import('./components/playlists/playlists').then(m => m.PlaylistsComponent) },
  { path: 'whats-new', title: 'What\'s New | VIBESKRTCH', loadComponent: () => import('./components/whats-new/whats-new').then(m => m.WhatsNewComponent) },
  { path: '**', redirectTo: '' },
];
