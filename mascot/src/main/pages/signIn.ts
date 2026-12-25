import { app, BrowserWindow } from 'electron';
import { closeQuietly, mayOpen, watchSession, websitePreferences } from './room.ts';

let open: BrowserWindow | null = null;

function signInWindow(title: string) {
  const window = new BrowserWindow({
    width: 980,
    height: 760,
    title: title || 'Sign in',
    backgroundColor: '#ffffff',
    webPreferences: websitePreferences(),
  });
  closeQuietly(window);
  window.on('page-title-updated', event => event.preventDefault());
  window.webContents.setWindowOpenHandler(() => ({
    action: 'allow',
    overrideBrowserWindowOptions: { width: 560, height: 720, webPreferences: websitePreferences() },
  }));
  return window;
}

export async function signIn({ url, title }: { url: string; title: string }) {
  if (!(await mayOpen(url))) return { error: 'local' };
  if (open && !open.isDestroyed()) open.close();
  const window = signInWindow(title);
  open = window;
  window.loadURL(url).catch(() => {});
  app.focus({ steal: true });
  window.focus();
  await new Promise<void>(resolve => window.on('closed', resolve));
  if (open === window) open = null;
  watchSession().flushStorageData();
  watchSession()
    .cookies.flushStore()
    .catch(() => {});
  return { ok: true };
}
