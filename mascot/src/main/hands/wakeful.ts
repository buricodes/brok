import type { AskMacLater, MacApp } from '../native/types.ts';
import { canHaveOwnWindow } from './browsers.ts';

const WAKES_WITHIN_MS = 4500;
const STAYS_AWAKE_MS = 5 * 60_000;

export class Wakeful {
  readonly #ask: AskMacLater;
  readonly #wokenAt = new Map<number, number>();
  #sleeps: NodeJS.Timeout | undefined;

  constructor(ask: AskMacLater) {
    this.#ask = ask;
  }

  note({ pid }: MacApp) {
    if (!this.#wokenAt.has(pid)) this.#wokenAt.set(pid, Date.now());
  }

  noteAgain({ pid }: MacApp) {
    this.#wokenAt.set(pid, Date.now());
  }

  stillWakingFor({ pid, bundleId }: MacApp) {
    if (!canHaveOwnWindow(bundleId)) return 0;
    const wokenAt = this.#wokenAt.get(pid) ?? Date.now();
    return Math.max(0, wokenAt + WAKES_WITHIN_MS - Date.now());
  }

  async wake(app: MacApp) {
    this.note(app);
    await this.#ask('wake', { pid: app.pid });
    this.sleepLater();
  }

  sleepLater() {
    clearTimeout(this.#sleeps);
    this.#sleeps = setTimeout(() => void this.#letSleep(), STAYS_AWAKE_MS);
    this.#sleeps.unref();
  }

  stayAwake() {
    clearTimeout(this.#sleeps);
  }

  async #letSleep() {
    const pids = [...this.#wokenAt.keys()];
    this.#wokenAt.clear();
    await this.#ask('release', { pids }).catch(() => {});
  }
}
