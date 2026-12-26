import * as Config from '../../config/config.ts';
import { now } from '../../lib/store.ts';
import * as DayLog from '../day/index.ts';
import { changed } from './changes.ts';
import { endWhenQuiet, isEnding, keepGoing } from './finish.ts';
import { visitNow } from './join/visitNow.ts';
import * as Live from './live/index.ts';
import { offers } from './offers.ts';
import { setSettings, settings } from './repository.ts';
import type { SeenCall } from './types.ts';

const OFFERED_MS = 45_000;
const DONE = { ok: true };

function callEnded(app: string) {
  const live = Live.current();
  if (offers.call?.app === app) offers.call = null;
  if (live?.meeting.app === app && !isEnding()) endWhenQuiet(live);
  return DONE;
}

export function callSeen({ app = '', title = '', on }: SeenCall) {
  if (!on) return callEnded(app);
  const live = Live.current();
  if (live?.meeting.app === app) keepGoing();
  if (live || visitNow() || !Config.get().deepgramKey || settings().never.includes(app)) return DONE;
  const name = DayLog.upcoming(true)?.title || title;
  if (settings().auto) Live.start({ title: name, app });
  else offers.call = { app, title: name, until: now() + OFFERED_MS };
  changed();
  return DONE;
}

export function notNow({ never }: { never?: unknown }) {
  if (never && offers.call) setSettings({ never: [...new Set([...settings().never, offers.call.app])] });
  offers.call = null;
  offers.ready = null;
  changed();
  return DONE;
}
