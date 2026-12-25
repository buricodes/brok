import { screen, systemPreferences } from 'electron';
import { OFF_LIMITS } from '../hands/index.ts';
import type { PointedItem } from '../hands/index.ts';
import { isUsingMac } from '../macWork/index.ts';
import { wait } from '../lib/wait.ts';
import { askMac, askMacLater, keyHelper, macHelper } from '../native/index.ts';
import type { KeyHelper, Spot } from '../native/types.ts';
import { showMarks } from '../notch/drawing.ts';
import { tellNotch } from '../notch/notchWindow.ts';
import { askForAccessibility } from '../permissions/accessibility.ts';
import { appIcon } from './appIcon.ts';
import { createControlTap } from './controlTap.ts';
import { isWaitingForUser, withoutOurWindow } from './ourWindow.ts';

const LONGEST_MS = 45_000;
const LOOK_EVERY_MS = 90;
const MARK_MS = 60_000;
const LONGEST_LABEL = 300;

function mark({ frame }: Spot) {
  if (!frame) return;
  const [x, y, w, h] = frame;
  showMarks({ add: [{ kind: 'highlight', x, y, w, h }], replace: true, forMs: MARK_MS });
}

class Picker {
  spot: PointedItem | null = null;
  #marked = '';

  async look() {
    const under = await askMacLater('at', screen.getCursorScreenPoint()).catch((): Spot => ({}));
    const owner = under.pid && !under.own ? askMac('running').find(app => app.pid === under.pid) : undefined;
    if (!owner || !under.frame || OFF_LIMITS.has(owner.bundleId)) return this.#forget();
    const { name: app, bundleId } = owner;
    const label = String(under.label || '').slice(0, LONGEST_LABEL);
    this.spot = { app, bundleId, role: under.role || '', label };
    const key = `${under.pid}|${under.frame.join(',')}`;
    if (key === this.#marked) return;
    this.#marked = key;
    mark(under);
  }

  #forget() {
    if (!this.#marked) return;
    this.#marked = '';
    this.spot = null;
    showMarks({ clear: true });
  }
}

async function waitForPick(helper: KeyHelper) {
  const picker = new Picker();
  const isTap = createControlTap();
  const until = Date.now() + LONGEST_MS;
  while (Date.now() < until) {
    const { clicks, keys, escapes } = askMac('touched');
    if (clicks && picker.spot) return picker.spot;
    if (keys || escapes || clicks) return null;
    if (isTap(helper.mods(), Date.now()) && picker.spot) return picker.spot;
    await picker.look();
    await wait(LOOK_EVERY_MS);
  }
  return null;
}

async function pickWatched(helper: KeyHelper) {
  tellNotch('pick-hint', true);
  try {
    askMac('watch', { on: true });
    askMac('touched', { reset: true });
    return await waitForPick(helper);
  } finally {
    showMarks({ clear: true });
    askMac('watch', { on: false });
    askMac('touched', { reset: true });
    tellNotch('pick-hint', false);
  }
}

export async function pickThing() {
  const helper = keyHelper;
  if (!macHelper || !helper) return { error: 'The notch app is missing its Mac helper.' };
  if (isWaitingForUser()) return { error: 'Already waiting for you to point at something.' };
  if (!systemPreferences.isTrustedAccessibilityClient(false)) {
    askForAccessibility();
    return { error: 'Brok needs Accessibility permission to see what you point at.' };
  }
  if (isUsingMac()) return { error: 'Brok is using your Mac right now. Try again when it is done.' };
  const picked = await withoutOurWindow(() => pickWatched(helper));
  return picked ? { ...picked, icon: await appIcon(picked.bundleId) } : { cancelled: true };
}
