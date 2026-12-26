import { DOCUMENT, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SwUpdate } from '@angular/service-worker';
import { filter, fromEvent, merge } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class AppUpdateService {
  private readonly updates = inject(SwUpdate);
  private readonly document = inject(DOCUMENT);
  private readonly available = signal(false);
  private checking = false;
  readonly updateAvailable = this.available.asReadonly();

  constructor() {
    const window = this.document.defaultView;
    if (!this.updates.isEnabled || !window) return;

    this.updates.versionUpdates.pipe(takeUntilDestroyed()).subscribe(event => {
      if (event.type === 'VERSION_READY') this.available.set(true);
    });

    merge(fromEvent(this.document, 'visibilitychange'), fromEvent(window, 'online')).pipe(
      filter(() => !this.document.hidden && window.navigator.onLine),
      takeUntilDestroyed(),
    ).subscribe(() => void this.checkForUpdate());
  }

  reload(): void {
    if (this.updateAvailable()) this.document.defaultView?.location.reload();
  }

  private async checkForUpdate(): Promise<void> {
    if (this.checking) return;
    this.checking = true;
    try {
      await this.updates.checkForUpdate();
    } catch {
      // Keep using the current cache if the connection drops during the check.
    } finally {
      this.checking = false;
    }
  }
}
