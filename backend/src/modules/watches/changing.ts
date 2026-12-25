import { now } from '../../lib/store.ts';
import * as Platform from '../../lib/platform.ts';
import { mascotPost } from '../../lib/notchLink.ts';
import * as Changes from './changes/index.ts';
import { toCondition } from './conditions.ts';
import { look, watchById } from './looking.ts';
import { hasBot, saveWatches, watches } from './repository.ts';
import { announce, watchOut } from './shown.ts';
import { short, wishOf } from './texts.ts';
import { MINUTE_MS, minutes } from './timing.ts';
import type { Watch, WatchChange } from './types.ts';

const SIGN_IN_MS = 30 * MINUTE_MS;

function switchOnOrOff(watch: Watch, isOn: boolean) {
  watch.on = isOn;
  if (!isOn) return;
  watch.nextAt = now();
  if (watch.kind === 'email') watch.seen.at = now();
}

export function changeWatch(id: string, { is, value, every, then, name, agentId, on }: WatchChange) {
  const watch = watchById(id);
  if (is) {
    watch.cond = toCondition(is, value);
    watch.seen.met = Changes.starts(watch.cond, watch.seen.text || '');
  }
  if (every) {
    watch.every = minutes(every);
    watch.nextAt = Math.min(watch.nextAt || Infinity, now() + watch.every * MINUTE_MS);
  }
  if (then !== undefined) watch.then = wishOf(then);
  if (name) watch.name = short(name, 80);
  if (agentId && hasBot(agentId)) watch.agentId = agentId;
  if (typeof on === 'boolean' && on !== watch.on) switchOnOrOff(watch, on);
  saveWatches();
  announce();
  return watchOut(watch);
}

export function removeWatch(id: string) {
  if (watches()[id]) {
    delete watches()[id];
    saveWatches();
    announce();
  }
  return { ok: true };
}

export async function signIn(id: string) {
  const watch = watchById(id);
  if (watch.kind !== 'page') return { page: 'apps' };
  if (!Platform.MAC) throw new Error('Signing in to a watched page works on the Mac app only for now.');
  const question = { url: watch.url, title: `Sign in to ${watch.host}` };
  const answer = await mascotPost('/page/signin', question, { timeoutMs: SIGN_IN_MS });
  const { error } = (await answer.json()) as { error?: string };
  if (error) throw new Error('That page could not be opened.');
  watch.how = 'window';
  look(id, true).catch(() => {});
  return { ok: true };
}
