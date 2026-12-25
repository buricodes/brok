import fs from 'node:fs';
import path from 'node:path';
import type { Point } from 'electron';
import { wait } from '../lib/wait.ts';
import type { AskMacLater, Frame, UnderPointer } from '../native/types.ts';
import type { FrontApp, SentItem } from './types.ts';

const SMALL_PICTURE = 48;
const WAKE_TRIES = 5;
const WAKE_PAUSE_MS = 110;

interface UnderNeeds {
  kitLater: AskMacLater;
  takePicture: (found: UnderPointer, frame: Frame) => Promise<string>;
  isBrowser: (bundleId?: string) => boolean;
}

const isWeb = (url = '') => /^https?:/.test(url);
const isBigEnough = ({ w, h }: Frame) => w >= SMALL_PICTURE && h >= SMALL_PICTURE;

async function read({ kitLater, isBrowser }: UnderNeeds, at: Point, app: FrontApp) {
  let found = await kitLater('under', at);
  if (!isBrowser(app.bundleId) || found.page) return found;
  for (let tries = 0; tries < WAKE_TRIES && !found.page && !found.secure; tries++) {
    found = await kitLater('under', { ...at, wake: true });
    if (!found.page) await wait(WAKE_PAUSE_MS);
  }
  await kitLater('release', { pids: [app.pid] });
  return found;
}

async function itemFrom(
  { takePicture }: UnderNeeds,
  found: UnderPointer,
  app: FrontApp,
  title: string,
): Promise<SentItem | null> {
  const { secure, file, picture, link, page } = found;
  if (secure) return null;
  const from = { app: app.name, title: page?.title || title, pageUrl: page?.url || '' };
  if (file && fs.existsSync(file))
    return { ...from, title: path.dirname(file), kind: 'files', paths: [file] };
  if (picture?.frame && isBigEnough(picture.frame)) {
    const shot = await takePicture(found, picture.frame).catch(() => '');
    return { ...from, kind: 'picture', name: picture.name, pictureUrl: picture.url, shot };
  }
  if (isWeb(link?.url)) return { ...from, kind: 'link', url: link?.url, name: link?.name };
  if (isWeb(page?.url)) return { ...from, kind: 'link', url: page?.url, name: page?.title };
  return null;
}

export const createUnder = (needs: UnderNeeds) => ({
  find: (at: Point, app: FrontApp) => read(needs, at, app).catch((): UnderPointer => ({})),
  itemFrom: (found: UnderPointer, app: FrontApp, title: string) => itemFrom(needs, found, app, title),
});
