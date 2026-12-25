import { writeLog } from '../lib/log.ts';
import { appInFront } from '../focus/lastApp.ts';
import { keyHelper } from '../native/index.ts';
import { tellNotch } from '../notch/notchWindow.ts';
import { prefs } from '../prefs/index.ts';
import type { StyleKind } from '../prefs/index.ts';
import { captureContext } from './context.ts';
import { watchField } from './field.ts';

const EVERY_MS = 60;
const ARM_MS = 300;
const CONTROL = 1;
const COMMAND = 2;
const OPTION = 4;
const EMAIL_APP = /\b(mail|gmail|outlook|superhuman|spark|thunderbird|proton mail)\b/i;
const CHAT_APP =
  /\b(messages|whatsapp|slack|discord|telegram|signal|messenger|instagram|teams|brok|wechat)\b/i;

export type Mode = 'dictate' | 'command';

export function styleKindFor(place: string): StyleKind {
  if (EMAIL_APP.test(place)) return 'email';
  return CHAT_APP.test(place) ? 'messages' : 'other';
}

export function createKeyReader(start: (mode: Mode) => void, stop: () => void) {
  let mode: Mode | null = null;
  let optionSince = 0;
  const begin = (next: Mode) => {
    mode = next;
    optionSince = 0;
    start(next);
  };
  const isStillHeld = (keys: number) => !!(keys & OPTION) && (mode === 'dictate' || !!(keys & CONTROL));
  const waitForKeys = (keys: number, now: number) => {
    const held = keys & (CONTROL | COMMAND | OPTION);
    if (held === (CONTROL | OPTION)) return begin('command');
    if (held !== OPTION) optionSince = 0;
    else if (!optionSince) optionSince = now;
    else if (now - optionSince >= ARM_MS) begin('dictate');
  };
  return (keys: number, now: number) => {
    if (!mode) return waitForKeys(keys, now);
    if (isStillHeld(keys)) return;
    mode = null;
    optionSince = 0;
    stop();
  };
}

function start(mode: Mode) {
  const context = captureContext();
  const front = appInFront();
  const kind = styleKindFor(`${front.name || ''} ${context.title || ''}`);
  watchField(front.pid);
  writeLog(`chord down ${mode}`);
  tellNotch(mode === 'dictate' ? 'dictate-start' : 'command-start', {
    lead: /\S$/.test(context.before || '') ? ' ' : '',
    relaxed: prefs.styles[kind] === 'very casual',
    target: front.pid || 0,
  });
}

function stop() {
  writeLog('chord up');
  tellNotch('dictate-stop');
}

export function watchKeys() {
  const helper = keyHelper;
  if (!helper?.mods) return;
  const read = createKeyReader(start, stop);
  setInterval(() => {
    let keys: number;
    try {
      keys = helper.mods();
    } catch {
      return;
    }
    read(keys, Date.now());
  }, EVERY_MS);
}
