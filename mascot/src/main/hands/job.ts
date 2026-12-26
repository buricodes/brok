import { screen } from 'electron';
import { wait } from '../lib/wait.ts';
import type { AskMac, AskMacLater, Frame, MacApp, Outcome } from '../native/types.ts';
import { BUSY, NEVER_PAUSED } from './limits.ts';
import type { HandsNeeds } from './types.ts';

const PACES = {
  careful: { glide: 650, after: 500 },
  normal: { glide: 230, after: 0 },
  fast: { glide: 110, after: 0 },
};
const QUIET_MS = 1200;
const FRONT_QUIET_MS = 2500;
const LONGEST_WAIT_MS = 60_000;
const CHECK_EVERY_MS = 150;
const SETTLES_MS = 120;
const COMES_FORWARD_TRIES = 3;
const COMES_FORWARD_MS = 600;
const CHECK_FRONT_EVERY_MS = 50;

const isPace = (speed: unknown): speed is keyof typeof PACES =>
  typeof speed === 'string' && Object.hasOwn(PACES, speed);

interface JobNeeds extends Pick<HandsNeeds, 'selfIds' | 'lastOther' | 'show'> {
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
  pace = PACES.normal;
  readonly woken = new Set<number>();
  readonly #needs: JobNeeds;
  #giveBack: MacApp | null = null;

  constructor(needs: JobNeeds) {
    this.#needs = needs;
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
      if ((moves ? Math.min(idleMs, stillMs) : idleMs) >= ms) break;
      if (Date.now() - started > maxMs) return { error: NEVER_PAUSED };
      await wait(CHECK_EVERY_MS);
    }
    askNow('touched', { reset: true });
    return { ok: true, waitedMs: Date.now() - started };
  }

  point(x: number, y: number, label = '', hold = false) {
    this.#needs.show({ x, y, label, hold, glide: this.pace.glide });
    return wait(hold ? 0 : this.pace.glide);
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

  async besideUser(): Promise<Outcome | null> {
    const stopped = this.stopCheck();
    const isSharing = () => this.appInFront()?.pid === this.app?.pid;
    if (stopped || !isSharing()) return stopped;
    const pause = await this.quiet();
    return pause.stopped || pause.error ? pause : null;
  }

  async inFront(work: () => Promise<Outcome>): Promise<Outcome> {
    const pause = await this.quiet({ ms: FRONT_QUIET_MS, moves: true });
    if (pause.stopped || pause.error) return pause;
    const mouse = screen.getCursorScreenPoint();
    try {
      return await work();
    } finally {
      await this.handBack();
      this.#needs.askNow('warp', mouse);
    }
  }

  async ready(): Promise<Outcome | null> {
    const problem = this.check();
    if (problem) return problem;
    const app = this.workingIn;
    const front = this.appInFront();
    if (front?.pid === app.pid) return null;
    if (front && !this.#giveBack) this.#giveBack = front;
    const isForward = await this.#bringForward(app);
    return this.check() || (isForward ? null : { error: `${app.name} did not come to the front.` });
  }

  async #bringForward(app: MacApp) {
    for (let tried = 0; tried < COMES_FORWARD_TRIES && !this.check(); tried++) {
      await this.#needs.ask('activate', { pid: app.pid });
      const until = Date.now() + COMES_FORWARD_MS;
      while (Date.now() < until) {
        await wait(CHECK_FRONT_EVERY_MS);
        if (this.appInFront()?.pid !== app.pid) continue;
        await wait(SETTLES_MS);
        return true;
      }
    }
    return false;
  }

  async handBack() {
    const before = this.#giveBack;
    this.#giveBack = null;
    if (before && this.app && this.#isOpen(before) && this.appInFront()?.pid === this.app.pid)
      await this.#needs.ask('activate', { pid: before.pid });
    return { ok: true };
  }

  begin(speed: unknown) {
    this.on = true;
    this.cancelled = false;
    this.softFocus = null;
    this.lastCall = Date.now();
    this.pace = isPace(speed) ? PACES[speed] : PACES.normal;
    this.app = this.currentApp();
    this.#needs.askNow('watch', { on: true });
  }

  async end() {
    await this.handBack();
    this.on = false;
    this.#needs.askNow('watch', { on: false });
    await this.#needs.ask('release', { pids: [...this.woken] });
    this.woken.clear();
    this.app = null;
    this.softFocus = null;
    this.#needs.show(null);
  }

  #isOpen(app: MacApp) {
    return this.#needs.askNow('running').some(running => running.pid === app.pid);
  }
}
