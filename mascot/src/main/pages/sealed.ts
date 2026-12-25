import { BrowserWindow, session } from 'electron';
import type { BrowserWindowOptions } from 'electron';
import { showKey } from '../brok/index.ts';
import { load, within } from './timing.ts';

const OWN_PAGE = /^(http:\/\/127\.0\.0\.1:\d+)\/brok\/app\/page-frame\?/;

export const homeOf = (url: string) => OWN_PAGE.exec(url)?.[1];

interface Sealing {
  partition: string;
  home: string;
  mayLoad: (url: string) => boolean;
  size: BrowserWindowOptions;
}

export function sealedWindow({ partition, home, mayLoad, size }: Sealing) {
  const sealed = session.fromPartition(partition);
  sealed.webRequest.onBeforeRequest(({ url }, answer) =>
    answer({ cancel: !(mayLoad(url) || /^(data|blob):/.test(url)) }),
  );
  showKey(sealed, home);
  sealed.setPermissionRequestHandler((_page, _permission, answer) => answer(false));
  const window = new BrowserWindow({
    show: false,
    frame: false,
    skipTaskbar: true,
    ...size,
    webPreferences: {
      session: sealed,
      sandbox: true,
      contextIsolation: true,
      offscreen: true,
      backgroundThrottling: false,
    },
  });
  window.webContents.setAudioMuted(true);
  return window;
}

export async function useWindow<Result>(
  window: BrowserWindow,
  url: string,
  ms: number,
  work: () => Promise<Result>,
) {
  const openAndWork = async () => {
    const { failed, status } = await load(window, url);
    return failed || status >= 400 ? { error: 'fail' } : work();
  };
  try {
    return await within(openAndWork(), ms);
  } catch {
    return { error: 'slow' };
  } finally {
    if (!window.isDestroyed()) window.destroy();
  }
}
