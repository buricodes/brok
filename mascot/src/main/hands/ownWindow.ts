import { execFile } from 'node:child_process';
import type { Rectangle } from 'electron';
import { wait } from '../lib/wait.ts';
import type { AskMac, AskMacLater, MacApp, Outcome } from '../native/types.ts';
import { canHaveOwnWindow } from './browsers.ts';
import {
  calmestDisplay,
  displayFor,
  displayHolding,
  freeDisplay,
  isVideo,
  isWhereTheyLook,
  placeOn,
} from './freeScreen.ts';
import type { Job } from './job.ts';
import type { StartingPoint } from './startingPoint.ts';

export const OWN_WINDOW = 'own window';
const SCRIPT_MS = 20_000;
const KEEP_TRIES = 10;
const TRY_EVERY_MS = 100;
const NOT_ALLOWED = /-1743/;
const PLACED_FOR_MS = 60 * 60_000;
const PRIVATE = 'incognito';
const NO_WINDOW = "Brok's own window is not open any more. Open the address instead.";

const SCRIPTS = {
  create: `set w to make new window
    set bounds of w to {(item 1 of argv) as integer, (item 2 of argv) as integer, (item 3 of argv) as integer, (item 4 of argv) as integer}
    set URL of active tab of w to item 5 of argv`,
  addTab: `set w to window id (item 1 of argv)
    make new tab at end of tabs of w with properties {URL:item 2 of argv}`,
  look: 'set w to window id (item 1 of argv)',
  front: 'set w to front window',
};
const scriptFor = (bundleId: string, what: keyof typeof SCRIPTS) => `on run argv
  tell application id "${bundleId}"
    ${SCRIPTS[what]}
    set {x1, y1, x2, y2} to bounds of w
    return (id of w as text) & linefeed & x1 & linefeed & y1 & linefeed & x2 & linefeed & y2 & linefeed & (title of w)
  end tell
end run`;

const windowsOf = (bundleId: string) => `on run argv
  set found to ""
  set gap to character id 9
  tell application id "${bundleId}"
    repeat with w in windows
      if visible of w then
        set {x1, y1, x2, y2} to bounds of w
        set found to found & (id of w as text) & gap & x1 & gap & y1 & gap & x2 & gap & y2 & gap & (mode of w) & gap & (title of w) & linefeed
      end if
    end repeat
  end tell
  return found
end run`;

const loadingIn = (bundleId: string) => `on run argv
  tell application id "${bundleId}" to return loading of active tab of window id (item 1 of argv)
end run`;

interface Opened {
  app: MacApp;
  id: string;
  isTheirs?: boolean;
}
interface Placed extends Opened {
  at: number;
}
interface Found {
  id: string;
  title: string;
  frame: { x: number; y: number; w: number; h: number };
}
interface Needs {
  ask: AskMacLater;
  askNow: AskMac;
  job: Job;
}

function readFound(answer: string): Found | null {
  const [id, ...rest] = answer.trim().split('\n');
  const [left, top, right, bottom] = rest.slice(0, 4).map(Number);
  if (!id || left === undefined || top === undefined || right === undefined || bottom === undefined)
    return null;
  if (![left, top, right, bottom].every(Number.isFinite)) return null;
  const frame = { x: left, y: top, w: right - left, h: bottom - top };
  return { id, title: rest.slice(4).join(' '), frame };
}

function readTheirs(line: string): Found | null {
  const [id = '', left, top, right, bottom, mode, ...title] = line.split('\t');
  if (mode === PRIVATE) return null;
  return readFound([id, left, top, right, bottom, title.join(' ')].join('\n'));
}

export class OwnWindow {
  readonly #needs: Needs;
  readonly #refused = new Set<string>();
  #opened: Opened | null = null;
  #placed: Placed | null = null;

  constructor(needs: Needs) {
    this.#needs = needs;
  }

  async title() {
    if (this.#opened?.isTheirs) this.#opened = null;
    const found = await this.#look();
    return found?.title || '';
  }

  get appName() {
    return this.#opened?.app.name || '';
  }

  async notePlaced(app: MacApp) {
    if (!canHaveOwnWindow(app.bundleId)) return;
    const found = await this.#run(app, 'front', []);
    this.#placed = found && { app, id: found.id, at: Date.now() };
  }

  async startIn({ app, window }: StartingPoint) {
    if (!app || !window || !canHaveOwnWindow(app.bundleId)) return;
    await this.#keep(app, { id: '', title: '', frame: window });
  }

  async isLoading(app: MacApp) {
    if (this.#opened?.app.pid !== app.pid || this.#needs.job.ownPid !== app.pid) return false;
    return (await this.#tell(app, loadingIn(app.bundleId), [this.#opened.id])) === 'true';
  }

  async goBack(): Promise<Outcome> {
    const found = await this.#look();
    if (!found || !this.#opened || !(await this.#keep(this.#opened.app, found))) return { error: NO_WINDOW };
    return { ok: true };
  }

  async open(app: MacApp, address: string) {
    if (this.#refused.has(app.bundleId)) return false;
    const { ask, job } = this.#needs;
    const isShared = job.appInFront()?.pid === app.pid;
    const theirs = this.#opened?.app.pid === app.pid ? null : await this.#theirWindow(app);
    if (this.#refused.has(app.bundleId)) return false;
    if (isShared) await ask('userWindow', { pid: app.pid });
    const found =
      (theirs && (await this.#run(app, 'addTab', [theirs, address]))) ||
      (await this.#addTab(app, address)) ||
      (await this.#create(app, address));
    if (!found) return false;
    const isTheirs = found.id === theirs || (this.#opened?.id === found.id && this.#opened.isTheirs);
    this.#opened = { app, id: found.id, isTheirs };
    const isKept = await this.#keep(app, found);
    if (isShared) await ask('giveWindowBack');
    return isKept;
  }

  async leave() {
    this.#needs.job.ownPid = null;
    await this.#needs.ask('keepWindow');
  }

  async #look() {
    if (!this.#opened) return null;
    const { app, id } = this.#opened;
    const isRunning = this.#needs.askNow('running').some(running => running.pid === app.pid);
    const found = isRunning ? await this.#run(app, 'look', [id]) : null;
    if (!found) this.#opened = null;
    return found;
  }

  async #isInUse(app: MacApp) {
    const { ask, job } = this.#needs;
    if (job.appInFront()?.pid !== app.pid) return false;
    const { own, aside } = await ask('aside', { pid: app.pid });
    return own && !aside;
  }

  async #addTab(app: MacApp, address: string) {
    if (this.#opened?.app.pid !== app.pid) return null;
    if (!(await this.goBack()).ok || !this.#opened) return null;
    if (!this.#opened.isTheirs && (await this.#isInUse(app))) return null;
    return this.#run(app, 'addTab', [this.#opened.id, address]);
  }

  async #theirWindow(app: MacApp) {
    const answer = await this.#tell(app, windowsOf(app.bundleId), []);
    const windows = (answer || '')
      .split('\n')
      .map(readTheirs)
      .filter(found => !!found);
    const { id, at = 0, app: placedIn } = this.#placed || {};
    const isRecent = placedIn?.pid === app.pid && Date.now() - at < PLACED_FOR_MS;
    const { askNow, job } = this.#needs;
    const { screen, isInTheirs, isTheirWindow } = job.start;
    const placed = isRecent && windows.find(window => window.id === id);
    if (placed && (!screen || displayHolding(placed.frame).id === this.#namedDisplay()?.id)) return id;
    if (screen && !isTheirWindow) return undefined;
    if (screen) return windows.find(window => this.#isOnNamedScreen(window))?.id;
    if (!isInTheirs && freeDisplay(askNow)) return undefined;
    return windows.find(({ frame }) => isWhereTheyLook(askNow, app, frame))?.id;
  }

  #isOnNamedScreen({ frame, title }: Found) {
    return !isVideo(title) && displayHolding(frame).id === this.#namedDisplay()?.id;
  }

  #namedDisplay() {
    const { askNow, job } = this.#needs;
    return job.start.screen ? displayFor(askNow, job.start.screen) : undefined;
  }

  #create(app: MacApp, address: string) {
    const display = this.#namedDisplay() || calmestDisplay(this.#needs.askNow);
    const { x, y, width, height }: Rectangle = placeOn(display);
    return this.#run(app, 'create', [x, y, x + width, y + height, address].map(String));
  }

  async #keep(app: MacApp, { frame }: Found) {
    const { ask, job } = this.#needs;
    for (let tried = 0; tried < KEEP_TRIES; tried++) {
      const kept = await ask('keepWindow', { pid: app.pid, ...frame });
      if (kept.ok) {
        job.app = app;
        job.ownPid = app.pid;
        return true;
      }
      await wait(TRY_EVERY_MS);
    }
    await this.leave();
    return false;
  }

  async #run(app: MacApp, what: keyof typeof SCRIPTS, given: string[]) {
    const answer = await this.#tell(app, scriptFor(app.bundleId, what), given);
    return answer === null ? null : readFound(answer);
  }

  #tell(app: MacApp, script: string, given: string[]) {
    return new Promise<string | null>(resolve =>
      execFile(
        '/usr/bin/osascript',
        ['-e', script, ...given],
        { timeout: SCRIPT_MS },
        (error, output, problem) => {
          if (error && NOT_ALLOWED.test(String(problem))) this.#refused.add(app.bundleId);
          resolve(error ? null : String(output).trim());
        },
      ),
    );
  }
}
