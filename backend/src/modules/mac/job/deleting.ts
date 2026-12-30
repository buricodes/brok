import { askHands } from '../hands.ts';
import type { LiveState } from '../types.ts';
import { lookAgain } from './named.ts';
import type { Job } from './types.ts';

const HOLDS_FILES_OR_MESSAGES =
  /\b(finder|path finder|forklift|commander one|mail|outlook|spark|airmail|superhuman|thunderbird|mimestream|messages|whatsapp|slack|discord|telegram|signal|messenger|teams|wechat|photos)\b/i;
const HOLDS_THEM_ONLINE =
  /mail|outlook|superhuman|hey\.com|messag|messenger|whatsapp|slack|discord|telegram|signal|teams|chat|drive|dropbox|icloud|photos|files|(^|\.)box\.com$/i;
const BROWSERS =
  /\b(chrome|chromium|brave|safari|firefox|edge|arc|vivaldi|opera|orion|zen|dia|comet|atlas)\b/i;

function pageOf(address = '') {
  try {
    const { protocol, host, pathname } = new URL(address);
    return /^https?:$/.test(protocol) ? { host, place: `${host}${pathname}` } : null;
  } catch {
    return null;
  }
}

export async function placeToDelete(job: Job, key: string, { app }: LiveState) {
  const name = app?.name || '';
  if (!key.startsWith('delete:') || !name || HOLDS_FILES_OR_MESSAGES.test(name)) return '';
  if (!BROWSERS.test(name)) return `${app!.bundleId || name} ${app!.pid}`;
  await lookAgain(job);
  if ((await askHands('live')).app?.pid !== app!.pid) return '';
  const page = pageOf(job.screen.page?.url);
  if (!page || HOLDS_THEM_ONLINE.test(page.place)) return '';
  return `${app!.pid} ${page.place}`;
}
