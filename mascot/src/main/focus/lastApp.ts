import { askMac, macHelper } from '../native/index.ts';
import type { MacApp } from '../native/types.ts';

const LOOK_EVERY_MS = 1500;

export const OUR_APPS: ReadonlySet<string> = new Set([
  'local.brok.mascot',
  'local.brok.bot',
  'com.github.Electron',
]);
const CHROMIUM: ReadonlySet<string | undefined> = new Set([
  'com.google.Chrome',
  'com.google.Chrome.canary',
  'com.brave.Browser',
  'com.microsoft.edgemac',
  'company.thebrowser.Browser',
  'com.vivaldi.Vivaldi',
  'com.operasoftware.Opera',
]);

export interface SeenApp extends MacApp {
  at: number;
}

const MOST_RECENT = 4;

let last: SeenApp | null = null;
let recent: SeenApp[] = [];

export const lastOtherApp = () => last;
export const recentApps = () => recent;
export const isChromium = (bundleId?: string) => CHROMIUM.has(bundleId);

export function appInFront(): Partial<MacApp> {
  try {
    return askMac('front');
  } catch {
    return {};
  }
}

export function userApp(): SeenApp | null {
  const { pid = 0, name = '', bundleId = '' } = appInFront();
  return bundleId && !OUR_APPS.has(bundleId) ? { pid, name, bundleId, at: Date.now() } : null;
}

export function trackFocus() {
  if (!macHelper) return;
  setInterval(() => {
    const app = userApp();
    if (!app) return;
    last = app;
    recent = [app, ...recent.filter(({ pid }) => pid !== app.pid)].slice(0, MOST_RECENT);
  }, LOOK_EVERY_MS);
}
