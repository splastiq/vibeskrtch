import { Injectable, OnDestroy, computed, effect, inject, signal, untracked } from '@angular/core';
import { AudioService } from './audio.service';
import { PreferencesService } from './preferences.service';

import { CUE_COUNT, CueSlot, LoopCue, normalizeCueSlots } from './cue.helpers';
export { CUE_COUNT } from './cue.helpers';
export type CueTimes = (number | null)[];

const EMPTY_CUES: CueSlot[] = Array(CUE_COUNT).fill(null);
const DB_NAME = 'vinyl-player';
const STORE_NAME = 'cues';
const HOLD_MS = 550;

@Injectable({ providedIn: 'root' })
export class CueService implements OnDestroy {
  private readonly audio = inject(AudioService);
  private readonly preferences = inject(PreferencesService);
  private dbPromise: Promise<IDBDatabase> | null = null;
  private holdTimer: ReturnType<typeof setTimeout> | null = null;
  private suppressClick = false;
  private revision = 0;
  private writes: Promise<void> = Promise.resolve();

  private readonly _slots = signal<CueSlot[]>(EMPTY_CUES);
  readonly times = computed<CueTimes>(() => this._slots().map(slot => typeof slot === 'number' ? slot : slot?.start ?? null));
  loopAt(index: number): LoopCue | null {
    const slot = this._slots()[index];
    return slot && typeof slot === 'object' ? slot : null;
  }
  readonly indices = computed(() =>
    Array.from({ length: this.preferences.cueCount() }, (_, i) => i),
  );
  readonly colors = [
    '#ff7b68',
    '#59caff',
    '#ffd166',
    '#65dda4',
    '#c49bff',
    '#f48fc5',
    '#ffad56',
    '#8bb5ab',
  ] as const;

  constructor() {
    effect(() => {
      const trackId = this.audio.trackId();
      untracked(() => {
        this._resetHold();
        this._slots.set(EMPTY_CUES);
        this.revision++;
      });
      if (!trackId) return;
      void this._load(trackId, this.revision);
    });
  }

  press(index: number): void {
    if (this.suppressClick) {
      this.suppressClick = false;
      return;
    }
    if (!this.audio.buffer() || index < 0 || index >= CUE_COUNT) return;

    const existing = this._slots()[index];
    if (existing == null) {
      const region = this.audio.activeLoop();
      const beats = this.audio.activeLoopBeats();
      if (region && beats !== null) {
        this._writeSlot(index, { type: 'loop', ...region, beats });
        return;
      }
      // The playhead signal is throttled; CUEs need the exact position.
      this._writeSlot(index, this.audio.currentPlayhead());
      return;
    }
    if (typeof existing === 'number') this.audio.seekTo(existing);
    else if (this.audio.recallRegionLoop(existing, existing.beats)) this.preferences.setLoopBeats(existing.beats);
  }

  onPointerDown(index: number): void {
    this._resetHold();
    this.suppressClick = false;
    if (this._slots()[index] == null) return;
    this.holdTimer = setTimeout(() => {
      this.holdTimer = null;
      this._writeSlot(index, null);
      this.suppressClick = true;
    }, HOLD_MS);
  }

  onPointerUp(): void {
    this._clearHoldTimer();
  }

  onContextMenu(event: Event, index: number): void {
    event.preventDefault();
    if (this._slots()[index] == null) return;
    this._resetHold();
    this.suppressClick = true;
    this._writeSlot(index, null);
  }

  private _writeSlot(index: number, slot: CueSlot): void {
    const next = [...this._slots()];
    next[index] = slot;
    this.revision++;
    this._slots.set(next);
    const trackId = this.audio.trackId();
    this.writes = this.writes.then(() => this._save(trackId, next));
  }

  private async _load(trackId: string, revision: number): Promise<void> {
    try {
      const db = await this._openDb();
      const stored = await new Promise<unknown>((resolve, reject) => {
        const req = db.transaction(STORE_NAME, 'readonly').objectStore(STORE_NAME).get(trackId);
        req.onsuccess = () => resolve((req.result as { times?: unknown } | undefined)?.times);
        req.onerror = () => reject(req.error);
      });
      if (this.audio.trackId() !== trackId || revision !== this.revision) return;
      this._slots.set(normalizeCueSlots(stored));
    } catch {
      // Keep any slots set while the database was opening.
    }
  }

  private async _save(trackId: string | null, times: CueSlot[]): Promise<void> {
    if (!trackId) return;
    try {
      const db = await this._openDb();
      await new Promise<void>((resolve, reject) => {
        const transaction = db.transaction(STORE_NAME, 'readwrite');
        transaction.objectStore(STORE_NAME).put({ trackId, times });
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
        transaction.onabort = () => reject(transaction.error);
      });
    } catch {
      // In-memory cues still work if IndexedDB is unavailable.
    }
  }

  private _openDb(): Promise<IDBDatabase> {
    this.dbPromise ??= new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'trackId' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => {
        this.dbPromise = null;
        reject(req.error);
      };
    });
    return this.dbPromise;
  }

  ngOnDestroy(): void { this._resetHold(); }

  private _resetHold(): void {
    this._clearHoldTimer();
    this.suppressClick = false;
  }

  private _clearHoldTimer(): void {
    if (this.holdTimer == null) return;
    clearTimeout(this.holdTimer);
    this.holdTimer = null;
  }
}
