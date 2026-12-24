import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MOCK_PLAYLISTS, MOCK_TRACKS, MockPlaylist } from './playlists.mock';

@Component({
  selector: 'app-playlists',
  templateUrl: './playlists.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
})
export class PlaylistsComponent {
  private nextId = Math.max(...MOCK_PLAYLISTS.map(playlist => playlist.id)) + 1;
  private readonly trackById = new Map(MOCK_TRACKS.map(track => [track.id, track]));
  protected readonly playlists = signal(MOCK_PLAYLISTS);
  protected readonly activeId = signal<number | null>(MOCK_PLAYLISTS[0]?.id ?? null);
  protected readonly active = computed(() => this.playlists().find(playlist => playlist.id === this.activeId()));
  protected readonly tracks = computed(() =>
    (this.active()?.trackIds ?? []).map(id => this.trackById.get(id)!));
  protected readonly name = signal('');
  protected readonly editing = signal(false);
  protected readonly folder = signal('');
  protected readonly query = signal('');
  protected readonly selected = signal<ReadonlySet<number>>(new Set());
  protected readonly folders = [...new Set(MOCK_TRACKS.map(track => track.folder))];
  protected readonly listedTracks = computed(() => {
    const folder = this.folder();
    const query = this.query().trim().toLowerCase();
    return MOCK_TRACKS.filter(track => (!folder || track.folder === folder) &&
      [track.title, track.artist, track.album, track.filename].some(value => value.toLowerCase().includes(query)));
  });
  protected readonly activeTrackIds = computed(() => new Set(this.active()?.trackIds));
  protected readonly addableTracks = computed(() =>
    this.listedTracks().filter(track => !this.activeTrackIds().has(track.id)));
  protected readonly allListedSelected = computed(() =>
    this.addableTracks().length > 0 && this.addableTracks().every(track => this.selected().has(track.id)));

  protected editName(dialog: HTMLDialogElement, playlist?: MockPlaylist): void {
    this.editing.set(!!playlist);
    this.name.set(playlist?.name ?? '');
    dialog.showModal();
  }

  protected saveName(event: SubmitEvent, dialog: HTMLDialogElement): void {
    event.preventDefault();
    const name = this.name().trim();
    if (!name) return;
    if (this.editing()) this.updateActive(playlist => ({ ...playlist, name }));
    else this.createPlaylist(name, []);
    dialog.close();
  }

  protected duplicate(): void {
    const playlist = this.active();
    if (playlist) this.createPlaylist(playlist.name + ' copy', [...playlist.trackIds]);
  }

  protected removePlaylist(dialog: HTMLDialogElement): void {
    const playlists = this.playlists().filter(playlist => playlist.id !== this.activeId());
    this.playlists.set(playlists);
    this.activeId.set(playlists[0]?.id ?? null);
    dialog.close();
  }

  protected openCatalog(dialog: HTMLDialogElement): void {
    this.folder.set('');
    this.query.set('');
    this.selected.set(new Set());
    dialog.showModal();
  }

  protected toggleTrack(id: number): void {
    if (this.activeTrackIds().has(id)) return;
    const selected = new Set(this.selected());
    if (!selected.delete(id)) selected.add(id);
    this.selected.set(selected);
  }

  protected toggleListed(): void {
    const selected = new Set(this.selected());
    const remove = this.allListedSelected();
    for (const track of this.addableTracks()) {
      if (remove) selected.delete(track.id);
      else selected.add(track.id);
    }
    this.selected.set(selected);
  }

  protected addSelected(dialog: HTMLDialogElement): void {
    const ids = [...this.selected()].filter(id => !this.activeTrackIds().has(id));
    this.updateActive(playlist => ({ ...playlist, trackIds: [...playlist.trackIds, ...ids] }));
    dialog.close();
  }

  protected removeTrack(id: number): void {
    this.updateActive(playlist => ({ ...playlist, trackIds: playlist.trackIds.filter(trackId => trackId !== id) }));
  }

  private createPlaylist(name: string, trackIds: number[]): void {
    const playlist = { id: this.nextId++, name, trackIds };
    this.playlists.update(playlists => [...playlists, playlist]);
    this.activeId.set(playlist.id);
  }

  private updateActive(update: (playlist: MockPlaylist) => MockPlaylist): void {
    this.playlists.update(playlists => playlists.map(playlist => playlist.id === this.activeId() ? update(playlist) : playlist));
  }
}
