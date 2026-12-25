import { session } from 'electron';
import type { BrowserWindow, Session } from 'electron';
import { createGate } from './address.ts';

const OUR_NAMES = /\s(Electron|Brok|brok-mascot)\/[\w.-]+/g;

const gate = createGate();
let watching: Session | null = null;

export function watchSession() {
  if (watching) return watching;
  const opened = session.fromPartition('persist:watch');
  watching = opened;
  opened.setUserAgent(opened.getUserAgent().replace(OUR_NAMES, ''));
  opened.webRequest.onBeforeRequest(({ url }, answer) => {
    gate(opened, url).then(
      ok => answer({ cancel: !ok }),
      () => answer({ cancel: true }),
    );
  });
  opened.setPermissionRequestHandler((_page, _permission, answer) => answer(false));
  opened.setPermissionCheckHandler(() => false);
  opened.on('will-download', event => event.preventDefault());
  return opened;
}

export const mayOpen = async (url: string) => /^https?:/.test(url) && gate(watchSession(), url);

export const websitePreferences = (more: { offscreen?: boolean; backgroundThrottling?: boolean } = {}) => ({
  session: watchSession(),
  sandbox: true,
  contextIsolation: true,
  nodeIntegration: false,
  spellcheck: false,
  ...more,
});

export const closeQuietly = (window: BrowserWindow) =>
  window.webContents.on('will-prevent-unload', event => event.preventDefault());
