// @vitest-environment jsdom
import '@angular/compiler';
import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import { SwUpdate, VersionEvent } from '@angular/service-worker';
import { Subject } from 'rxjs';
import { afterEach, expect, it, vi } from 'vitest';
import { AppUpdateService } from './app-update.service';

TestBed.initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
afterEach(() => TestBed.resetTestingModule());

function setup(isEnabled = true) {
  const reload = vi.fn();
  const window = Object.assign(new EventTarget(), { navigator: { onLine: true }, location: { reload } });
  const document = Object.assign(new EventTarget(), { defaultView: window, hidden: false });
  const events = new Subject<VersionEvent>();
  const checkForUpdate = vi.fn<() => Promise<boolean>>().mockResolvedValue(false);
  TestBed.configureTestingModule({ providers: [
    { provide: DOCUMENT, useValue: document },
    { provide: SwUpdate, useValue: { isEnabled, versionUpdates: events, checkForUpdate } },
  ] });
  return { service: TestBed.inject(AppUpdateService), events, reload, window, document, checkForUpdate };
}

it('offers a manual reload only when the new version is ready', () => {
  const { service, events, reload } = setup();
  service.reload();
  events.next({ type: 'VERSION_DETECTED', version: { hash: 'new' } });
  expect(service.updateAvailable()).toBe(false);
  expect(reload).not.toHaveBeenCalled();

  events.next({ type: 'VERSION_READY', currentVersion: { hash: 'old' }, latestVersion: { hash: 'new' } });
  expect(service.updateAvailable()).toBe(true);
  expect(reload).not.toHaveBeenCalled();
  service.reload();
  expect(reload).toHaveBeenCalledOnce();
});

it('checks on return to a visible online app and coalesces checks in flight', async () => {
  const { document, window, checkForUpdate } = setup();
  document.hidden = true;
  document.dispatchEvent(new Event('visibilitychange'));
  expect(checkForUpdate).not.toHaveBeenCalled();
  document.hidden = false;
  window.navigator.onLine = false;
  document.dispatchEvent(new Event('visibilitychange'));
  expect(checkForUpdate).not.toHaveBeenCalled();
  window.navigator.onLine = true;
  window.dispatchEvent(new Event('online'));
  document.dispatchEvent(new Event('visibilitychange'));
  expect(checkForUpdate).toHaveBeenCalledOnce();
  await Promise.resolve();
  document.dispatchEvent(new Event('visibilitychange'));
  expect(checkForUpdate).toHaveBeenCalledTimes(2);
});

it('does not check for updates when the service worker is disabled', () => {
  const { service, window, checkForUpdate } = setup(false);
  window.dispatchEvent(new Event('online'));
  expect(service.updateAvailable()).toBe(false);
  expect(checkForUpdate).not.toHaveBeenCalled();
});
