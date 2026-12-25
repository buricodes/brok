import { BrowserWindow } from 'electron';
import type { WebContents } from 'electron';
import { wait } from '../lib/wait.ts';
import { closeQuietly, mayOpen, websitePreferences } from './room.ts';
import type { Wish } from './schema.ts';
import { readScript } from './script.ts';
import { load, within } from './timing.ts';
import type { PageRead } from './types.ts';

const WIDTH = 1120;
const HEIGHT = 700;
const IDLE_MS = 45_000;
const READ_MS = 35_000;
const SCRIPT_MS = 6000;
const LOOKS = 9;
const WORLD = 77;
const OFFLINE = [-105, -106, -109, -137];
const BLOCKED = -20;

let window: BrowserWindow | null = null;
let idleTimer: NodeJS.Timeout | undefined;

type RunScript = (code: string) => Promise<PageRead>;
interface Reading extends Partial<PageRead> {
  error?: string;
  status?: number;
  picture?: string;
}

function whyFailed(code: number) {
  if (OFFLINE.includes(code)) return 'offline';
  return code === BLOCKED ? 'local' : 'fail';
}

function close() {
  clearTimeout(idleTimer);
  if (window && !window.isDestroyed()) window.destroy();
  window = null;
}

function hiddenWindow() {
  clearTimeout(idleTimer);
  if (window && !window.isDestroyed()) return window;
  window = new BrowserWindow({
    width: WIDTH,
    height: HEIGHT,
    show: false,
    frame: false,
    skipTaskbar: true,
    webPreferences: websitePreferences({ offscreen: true, backgroundThrottling: false }),
  });
  window.webContents.setAudioMuted(true);
  window.webContents.setFrameRate(10);
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  closeQuietly(window);
  return window;
}

const scriptRunner =
  (contents: WebContents): RunScript =>
  code =>
    within(contents.executeJavaScriptInIsolatedWorld(WORLD, [{ code }]), SCRIPT_MS) as Promise<PageRead>;

async function readSettled(run: RunScript, wish: Wish) {
  let page: PageRead | null = null;
  let before = '';
  for (let look = 0; look < LOOKS; look++) {
    await wait(look ? 700 : 400);
    page = await run(readScript({ ...wish, find: '' }));
    if (page.found && page.text && page.text === before) break;
    before = page.text;
  }
  return page;
}

async function takePicture(contents: WebContents) {
  await wait(350);
  const image = await within(contents.capturePage(), 5000).catch(() => null);
  if (!image || image.isEmpty()) return {};
  const fitting = image.getSize().width > WIDTH ? image.resize({ width: WIDTH }) : image;
  return { picture: fitting.toJPEG(82).toString('base64') };
}

async function readOnce(wish: Wish): Promise<Reading> {
  const current = hiddenWindow();
  const { webContents } = current;
  const run = scriptRunner(webContents);
  try {
    const { failed, status } = await load(current, wish.url);
    if (failed) return { error: whyFailed(failed) };
    const page = await readSettled(run, wish);
    if (!wish.parts) return { ...page, status };
    const withParts = await run(readScript({ ...wish, withParts: true }));
    return { ...withParts, ...(await takePicture(webContents)), status };
  } catch {
    return { error: 'slow' };
  } finally {
    if (!current.isDestroyed()) await within(current.loadURL('about:blank'), 2000).catch(close);
    clearTimeout(idleTimer);
    idleTimer = setTimeout(close, IDLE_MS);
  }
}

export async function readWebsite(wish: Wish): Promise<Reading> {
  if (!(await mayOpen(wish.url))) return { error: 'local' };
  const attempt = () => within(readOnce(wish), READ_MS).catch((): Reading => ({ error: 'slow' }));
  const first = await attempt();
  if (first.error !== 'slow') return first;
  close();
  const second = await attempt();
  if (second.error === 'slow') close();
  return second;
}
