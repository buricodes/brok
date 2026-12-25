import type { AskMacLater } from '../native/types.ts';
import { callInApp, callInTitles, isBrowserListening } from './callNames.ts';
import type { Call } from './callNames.ts';

const EVERY_MS = 4000;
const LOOKS_TO_BE_SURE = 2;

export interface CallNews {
  app: string;
  title?: string;
  on: boolean;
}

export function createCallWatch(ask: AskMacLater, tell: (news: CallNews) => void) {
  let current: Call | null = null;
  let looks = 0;
  let isBusy = false;

  async function find() {
    const { apps = [] } = await ask('micApps');
    const ids = apps.map(app => app.bundleId);
    const inApp = callInApp(ids);
    if (inApp || !isBrowserListening(ids)) return inApp;
    if (current?.isSite) return current;
    const { front, screens = [] } = await ask('screens');
    const windows = screens.flatMap(screen => screen.windows || []);
    const titles = [front?.title, ...windows.map(window => window.title)];
    return callInTitles(titles.filter(title => !!title).map(String));
  }
  function note(call: Call | null) {
    if (current && call?.app !== current.app) {
      tell({ app: current.app, on: false });
      current = null;
      looks = 0;
    }
    if (call && !current && ++looks >= LOOKS_TO_BE_SURE) {
      current = call;
      tell({ app: call.app, title: call.title, on: true });
    }
    if (!call) looks = 0;
  }
  return async function look() {
    if (isBusy) return;
    isBusy = true;
    try {
      note(await find());
    } catch {
    } finally {
      isBusy = false;
    }
  };
}

export const watchCalls = (ask: AskMacLater, tell: (news: CallNews) => void) =>
  setInterval(createCallWatch(ask, tell), EVERY_MS);
