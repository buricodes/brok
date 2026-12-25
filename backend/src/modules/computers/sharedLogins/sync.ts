import type { Cookie, SharedBox } from '../types.ts';
import { giveCookies, readCookies, writeCookies } from './browser.ts';
import { ended, idOf, isLive, signatureOf } from './cookies.ts';
import { jar, saveJar, seen } from './jar.ts';

type Signatures = Map<string, string | undefined>;
type Cookies = Map<string, Cookie>;
interface Changes {
  taken: Map<string, string>;
  removed: Cookies;
}

function take(changes: Changes, id: string, cookie: Cookie, from: string) {
  jar[id] = cookie;
  changes.taken.set(id, from);
  changes.removed.delete(id);
}

function remove(changes: Changes, id: string, cookie: Cookie) {
  changes.removed.set(id, cookie);
  delete jar[id];
  changes.taken.delete(id);
}

async function give(box: SharedBox, cookies: Cookie[], there: Signatures) {
  const landed = await giveCookies(box, cookies).catch(() => []);
  for (const [id, signature] of landed) there.set(id, signature);
}

async function meetNewBrowser(box: SharedBox, cookies: Cookies, there: Signatures, changes: Changes) {
  const missing = Object.entries(jar)
    .filter(([id, cookie]) => isLive(cookie) && there.get(id) !== signatureOf(cookie))
    .map(([, cookie]) => cookie);
  for (const [id, cookie] of cookies) if (!jar[id]) take(changes, id, cookie, box.name);
  await give(box, missing, there);
}

function noteChanges(box: SharedBox, cookies: Cookies, before: Signatures, changes: Changes) {
  for (const [id, cookie] of cookies) {
    const signature = signatureOf(cookie);
    const known = jar[id];
    const isNew = before.get(id) !== signature;
    if (isNew && (!known || signatureOf(known) !== signature)) take(changes, id, cookie, box.name);
  }
  for (const [id, signature] of before) {
    const known = jar[id];
    if (cookies.has(id) || !known || known.session) continue;
    if (isLive(known) && signatureOf(known) === signature) remove(changes, id, known);
  }
}

async function collectFrom(box: SharedBox, changes: Changes) {
  const now = await readCookies(box.cdp).catch(() => null);
  if (!now) return;
  const last = seen.get(box.name);
  const cookies: Cookies = new Map(now.cookies.map(cookie => [idOf(cookie), cookie]));
  const there: Signatures = new Map([...cookies].map(([id, cookie]) => [id, signatureOf(cookie)]));
  if (last && last.browser === now.browser) noteChanges(box, cookies, new Map(last.cookies), changes);
  else await meetNewBrowser(box, cookies, there, changes);
  seen.set(box.name, { browser: now.browser, cookies: [...there] });
}

async function passOnTo(box: SharedBox, { taken, removed }: Changes) {
  const last = seen.get(box.name);
  if (!last) return;
  const there: Signatures = new Map(last.cookies);
  const fromOthers = [...taken].filter(([, from]) => from !== box.name).map(([id]) => jar[id]!);
  await give(box, fromOthers, there);
  const signedOut = [...removed].filter(([id]) => there.has(id));
  try {
    await writeCookies(
      box.cdp,
      signedOut.map(([, cookie]) => ended(cookie)),
    );
    for (const [id] of signedOut) there.delete(id);
  } catch {}
  last.cookies = [...there];
}

async function pass(boxes: SharedBox[]) {
  const changes: Changes = { taken: new Map(), removed: new Map() };
  const before = JSON.stringify([...seen]);
  for (const box of boxes) await collectFrom(box, changes);
  const hasChanged = changes.taken.size > 0 || changes.removed.size > 0;
  if (hasChanged) for (const box of boxes) await passOnTo(box, changes);
  if (hasChanged || JSON.stringify([...seen]) !== before) saveJar();
}

let queue: Promise<void> = Promise.resolve();
export function sync(boxes: SharedBox[]) {
  queue = queue.then(() => pass(boxes)).catch(() => {});
  return queue;
}
export const forget = (boxName: string) => seen.delete(boxName);
