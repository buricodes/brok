import { pathToFileURL } from 'node:url';
import { session } from 'electron';
import { BROK, showKey } from '../brok/index.ts';
import { APP_FOLDER, pageFile } from '../lib/appFolder.ts';
import { hasOrigin } from './links.ts';

const COMPUTER_SCREEN = /^http:\/\/127\.0\.0\.1:\d+\//;
const FOR_COMPUTERS = ['fullscreen', 'clipboard-read', 'clipboard-sanitized-write'];
const FOR_BROK = [...FOR_COMPUTERS, 'media', 'notifications'];

export function isAllowed(url: string, permission: string) {
  const isNotch = url === pathToFileURL(pageFile('notch')).href;
  if (isNotch && permission === 'display-capture') return true;
  const isBrok = hasOrigin(url, BROK) || url.startsWith(`${pathToFileURL(APP_FOLDER).href}/`);
  if (isBrok && FOR_BROK.includes(permission)) return true;
  return COMPUTER_SCREEN.test(url) && FOR_COMPUTERS.includes(permission);
}

export function allowMedia() {
  showKey(session.defaultSession, BROK);
  session.defaultSession.setPermissionRequestHandler((contents, permission, answer, details) =>
    answer(isAllowed(String(details?.requestingUrl || contents.getURL()), permission)),
  );
}
