import { powerMonitor } from 'electron';
import { postToBrok } from '../brok/index.ts';
import { OFF_LIMITS } from '../hands/index.ts';
import { askMacLater } from '../native/index.ts';
import type { SeenScreens } from '../native/types.ts';
import { isOn } from '../prefs/index.ts';

const LOOK_EVERY_MS = 10_000;
const SEND_EVERY_MS = 60_000;
const SAMPLES_KEPT = 1800;

type Sample = ReturnType<typeof asSample>;

const samples: Sample[] = [];
let sentAt = Date.now();
let isBusy = false;

export function withoutSecrets({ front = {}, screens, locked }: SeenScreens): SeenScreens {
  const secret = !!front.secret || OFF_LIMITS.has(front.bundleId);
  if (!secret) return { front: { ...front, secret }, screens, locked };
  return {
    front: { ...front, title: '', secret },
    screens: screens?.map(screen => ({
      ...screen,
      windows: screen.windows?.map(window => (window.pid === front.pid ? { ...window, title: '' } : window)),
    })),
    locked,
  };
}

function asSample(seen: SeenScreens) {
  const { front = {}, screens, locked } = withoutSecrets(seen);
  return {
    t: Date.now(),
    idle: powerMonitor.getSystemIdleTime(),
    locked: !!locked,
    front: { app: front.app, title: front.title, secret: !!front.secret },
    screens,
  };
}

function sendSamples() {
  const sending = samples.splice(0);
  sentAt = Date.now();
  postToBrok('/brok/day/samples', { samples: sending }).catch(() => {
    if (samples.length < SAMPLES_KEPT) samples.unshift(...sending);
  });
}

async function look() {
  if (!isOn('dayTracking') || isBusy) return;
  isBusy = true;
  try {
    samples.push(asSample(await askMacLater('screens')));
  } catch {
  } finally {
    isBusy = false;
  }
  if (samples.length && Date.now() - sentAt >= SEND_EVERY_MS) sendSamples();
}

export const trackDay = () => setInterval(look, LOOK_EVERY_MS);
