import { screen } from 'electron';
import { wait } from '../lib/wait.ts';
import type { AskMac, AskMacLater, Frame, MacApp, Outcome } from '../native/types.ts';
import { BUSY, NEVER_PAUSED } from './limits.ts';
import { BrokPointer } from './pointer.ts';
import type { StartingPoint } from './startingPoint.ts';
import type { HandsNeeds } from './types.ts';

const PACES = {
  careful: { glide: 650, after: 500 },
  normal: { glide: 240, after: 0 },
  fast: { glide: 140, after: 0 },
};
const QUIET_MS = 1200;
const STILL_MS = 700;
const LONGEST_WAIT_MS = 60_000;
const CHECK_EVERY_MS = 150;
const SETTLES_MS = 120;
const COMES_FORWARD_TRIES = 3;
const COMES_FORWARD_MS = 600;
const CHECK_FRONT_EVERY_MS = 50;

const ANYWHERE: StartingPoint = {
  screen: null,
  app: null,
  window: null,
  isInTheirs: false,
  isTheirWindow: false,
};

const isPace = (speed: unknown): speed is keyof typeof PACES =>
  typeof speed === 'string' && Object.hasOwn(PACES, speed);

interface JobNeeds extends Pick<HandsNeeds, 'selfIds' | 'lastOther' | 'show' | 'panelRect'> {
  ask: AskMacLater;
  askNow: AskMac;
}

interface Pause {
  ms?: number;
  maxMs?: number;
  moves?: boolean;
}

export class Job {
  on = false;
  cancelled = false;
  app: MacApp | null = null;
  window: Frame | null = null;
  softFocus: number | null = null;
  lastCall = 0;
  lastSeen: string[] = [];
  pace = PACES.normal;
  start = ANYWHERE;
  readonly woken = new Set<number>();
  readonly pointer: BrokPointer;
  readonly #needs: JobNeeds;
  #giveBack: MacApp | null = null;
  #hasTakenWindow = false;
  ownPid: number | null = null;

  constructor(needs: JobNeeds) {
    this.#needs = needs;
    this.pointer = new BrokPointer(needs);
  }

  get workingIn() {
    if (!this.app) throw new Error('There is no app to work in.');
    return this.app;
  }

  appInFront() {
    const { askNow, selfIds } = this.#needs;
    const { pid = 0, name = '', bundleId = '' } = askNow('front');
    return bundleId && !selfIds.has(bundleId) ? { pid, name, bundleId } : null;
  }

  currentApp() {
    if (this.on && this.app && this.#isOpen(this.app)) return this.app;
    return this.appInFront() || this.app || this.#needs.lastOther();
  }

  interruption() {
    if (!this.on) return 'ended';
    if (this.cancelled) return 'stop';
    return this.#needs.askNow('touched').escapes ? 'escape' : null;
  }

  async quiet({ ms = QUIET_MS, maxMs = LONGEST_WAIT_MS, moves = false }: Pause = {}) {
    const { askNow } = this.#needs;
    const started = Date.now();
    for (;;) {
      const stopped = this.interruption();
      if (stopped) return { stopped };
      const { idleMs, stillMs } = askNow('touched');
      if (idleMs >= ms && (!moves || stillMs >= STILL_MS)) break;
      if (Date.now() - started > maxMs) return { error: NEVER_PAUSED };
      await wait(CHECK_EVERY_MS);
    }
    askNow('touched', { reset: true });
    return { ok: true, waitedMs: Date.now() - started };
  }

  stopCheck(): Outcome | null {
    const stopped = this.interruption();
    return stopped ? { stopped } : null;
  }

  check(): Outcome | null {
    const stopped = this.stopCheck();
    if (stopped) return stopped;
    const { clicks, keys } = this.#needs.askNow('touched');
    return clicks || keys ? { error: BUSY } : null;
  }

  isSharingApp() {
    return this.appInFront()?.pid === this.app?.pid;
  }

  async isAside() {
    if (!this.app || this.ownPid !== this.app.pid) return false;
    return (await this.#needs.ask('aside', { pid: this.app.pid })).aside;
  }

  async besideUser(): Promise<Outcome | null> {
    const stopped = this.stopCheck();
    if (stopped || !this.isSharingApp() || (await this.isAside())) return stopped;
    const pause = await this.quiet();
    return pause.stopped || pause.error ? pause : null;
  }

  async inFront(work: () => Promise<Outcome>, { usesMouse = false } = {}): Promise<Outcome> {
    const pause = await this.quiet({ moves: usesMouse });
    if (pause.stopped || pause.error) return pause;
    const mouse = screen.getCursorScreenPoint();
    const startedAt = Date.now();
    try {
      return await work();
    } finally {
      await this.handBack();
      const isUntouched = this.#needs.askNow('touched').stillMs > Date.now() - startedAt;
      if (usesMouse && isUntouched) this.#needs.askNow('warp', mouse);
    }
  }

  async ready(): Promise<Outcome | null> {
    const problem = this.check();
    if (problem) return problem;
    const app = this.workingIn;
    const front = this.appInFront();
    const isSharing = front?.pid === app.pid;
    const isAside = await this.isAside();
    if (isSharing && !isAside) return null;
    if (isAside && !this.#hasTakenWindow) {
      await this.#needs.ask('userWindow', { pid: app.pid });
      this.#hasTakenWindow = true;
    }
    if (front && !isSharing && !this.#giveBack) this.#giveBack = front;
    const isForward = await this.#bringForward(app);
    return this.check() || (isForward ? null : { error: `${app.name} did not come to the front.` });
  }

  async #bringForward(app: MacApp) {
    for (let tried = 0; tried < COMES_FORWARD_TRIES && !this.check(); tried++) {
      await this.#needs.ask('activate', { pid: app.pid });
      const until = Date.now() + COMES_FORWARD_MS;
      while (Date.now() < until) {
        await wait(CHECK_FRONT_EVERY_MS);
        if (this.appInFront()?.pid !== app.pid || (await this.isAside())) continue;
        await wait(SETTLES_MS);
        return true;
      }
    }
    return false;
  }

  async handBack() {
    const before = this.#giveBack;
    this.#giveBack = null;
    if (this.#hasTakenWindow) await this.#needs.ask('giveWindowBack');
    this.#hasTakenWindow = false;
    if (before && this.app && this.#isOpen(before) && this.appInFront()?.pid === this.app.pid)
      await this.#needs.ask('activate', { pid: before.pid });
    return { ok: true };
  }

  begin(speed: unknown, start: StartingPoint) {
    this.on = true;
    this.cancelled = false;
    this.softFocus = null;
    this.lastCall = Date.now();
    this.lastSeen = [];
    this.pace = isPace(speed) ? PACES[speed] : PACES.normal;
    this.app = null;
    this.start = start;
    this.app = start.app || this.currentApp();
    this.ownPid = null;
    this.pointer.glide = this.pace.glide;
    this.pointer.come();
    this.#needs.askNow('watch', { on: true });
  }

  async end(isDone = false) {
    this.pointer.leave(isDone);
    await this.handBack();
    this.on = false;
    this.#needs.askNow('watch', { on: false });
    await this.#needs.ask('release', { pids: [...this.woken] });
    this.woken.clear();
    if (this.ownPid) await this.#needs.ask('keepWindow');
    this.ownPid = null;
    this.app = null;
    this.softFocus = null;
  }

  #isOpen(app: MacApp) {
    return this.#needs.askNow('running').some(running => running.pid === app.pid);
  }
}
