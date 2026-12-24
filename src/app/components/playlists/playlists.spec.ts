import '@angular/compiler';
import { describe, expect, it, vi } from 'vitest';
import { PlaylistsComponent } from './playlists';

function mockDialog(): HTMLDialogElement {
  return { showModal: vi.fn(), close: vi.fn() } as unknown as HTMLDialogElement;
}

describe('mock playlists', () => {
  it('adds visible tracks across folders without adding existing tracks twice', () => {
    const page = new PlaylistsComponent();
    const dialog = mockDialog();
    page['openCatalog'](dialog);
    page['folder'].set('Breaks');
    page['toggleListed']();
    page['folder'].set('Warmup');
    page['toggleTrack'](7);
    expect([...page['selected']()]).toEqual([5, 6, 7]);
    page['addSelected'](dialog);
    expect(page['active']()?.trackIds).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(dialog.close).toHaveBeenCalledOnce();
  });

  it('clears only the visible selection', () => {
    const page = new PlaylistsComponent();
    page['folder'].set('Breaks');
    page['toggleListed']();
    page['folder'].set('Warmup');
    page['toggleListed']();
    page['toggleListed']();
    expect([...page['selected']()]).toEqual([5, 6]);
  });

  it('duplicates a playlist without sharing editable track membership', () => {
    const page = new PlaylistsComponent();
    const original = page['active']()!;
    page['duplicate']();
    expect(page['active']()?.name).toBe(original.name + ' copy');
    page['removeTrack'](1);
    expect(page['active']()?.trackIds).toEqual([2, 3, 4]);
    expect(page['playlists']().find(playlist => playlist.id === original.id)?.trackIds).toEqual([1, 2, 3, 4]);
    page['removePlaylist'](mockDialog());
    expect(page['active']()).toEqual(original);
  });

  it('creates and renames a playlist with a trimmed name', () => {
    const page = new PlaylistsComponent();
    const dialog = mockDialog();
    const event = { preventDefault: vi.fn() } as unknown as SubmitEvent;
    page['editName'](dialog);
    page['name'].set('  Weekend  ');
    page['saveName'](event, dialog);
    const created = page['active']()!;
    expect(created.name).toBe('Weekend');
    expect(created.trackIds).toEqual([]);
    page['editName'](dialog, created);
    page['name'].set('Sunday');
    page['saveName'](event, dialog);
    expect(page['active']()).toEqual({ ...created, name: 'Sunday' });
  });
});
