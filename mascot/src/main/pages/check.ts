import type { NativeImage } from 'electron';
import { wait } from '../lib/wait.ts';
import { homeOf, sealedWindow, useWindow } from './sealed.ts';
import { within } from './timing.ts';

const WORLD = 78;
const CHECK_MS = 30_000;
const WIDTH = 1000;
const NARROW = 480;
const HEIGHT = 760;
const ERRORS_KEPT = 12;
const LONGEST_ERROR = 400;
const RUNS_OFF = 'document.documentElement.scrollWidth > innerWidth + 2';

function smallPicture(image: NativeImage | null) {
  if (!image || image.isEmpty()) return '';
  const fitting = image.getSize().width > WIDTH ? image.resize({ width: WIDTH }) : image;
  return fitting.toJPEG(80).toString('base64');
}

export async function checkOwnPage({ url }: { url: string }) {
  const home = homeOf(url);
  if (!home) return { error: 'local' };
  const errors = new Set<string>();
  const window = sealedWindow({
    partition: 'page-check',
    home,
    mayLoad: address => address === url || address.startsWith(`${home}/brok/app/page-image/`),
    size: { width: WIDTH, height: HEIGHT },
  });
  const { webContents } = window;
  webContents.on('console-message', ({ level, message }) => {
    if (level === 'error' && errors.size < ERRORS_KEPT) errors.add(String(message).slice(0, LONGEST_ERROR));
  });
  return useWindow(window, url, CHECK_MS, async () => {
    await wait(1100);
    const image = await within(webContents.capturePage(), 5000).catch(() => null);
    window.setContentSize(NARROW, HEIGHT);
    await wait(250);
    const looking = webContents.executeJavaScriptInIsolatedWorld(WORLD, [{ code: RUNS_OFF }]);
    const wide = await within(looking, 3000).catch(() => false);
    return { errors: [...errors], wide, picture: smallPicture(image) };
  });
}
