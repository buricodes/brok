import * as InPage from './inPage.ts';
import { FilmStopped } from './words.ts';
import type { Tab } from '../logins/index.ts';
import type { Camera } from './camera.ts';
import type { Pointer } from './pointer.ts';
import type { Action, AimedAction, FieldAction, Key, PressAction, Spot, WaitAction } from './types.ts';
import { wait } from '../../lib/wait.ts';

interface Tools {
  tab: Tab;
  pointer: Pointer;
  camera: Camera;
  requireGoing: () => void;
}
type TargetAction = AimedAction | FieldAction;

const APPEARS_MS = 8000;
const LOADS_MS = 20_000;
const KEY_CODES: Record<Key, number> = {
  Enter: 13,
  Tab: 9,
  Escape: 27,
  ArrowDown: 40,
  ArrowUp: 38,
  ArrowLeft: 37,
  ArrowRight: 39,
  Space: 32,
};

export class Player {
  declare tab: Tab;
  declare pointer: Pointer;
  declare camera: Camera;
  declare requireGoing: () => void;
  constructor({ tab, pointer, camera, requireGoing }: Tools) {
    Object.assign(this, { tab, pointer, camera, requireGoing });
  }
  async ask<Given extends unknown[], Answer>(
    fn: (...given: Given) => Answer,
    ...args: Given
  ): Promise<Answer> {
    return (await this.tab.run(fn, ...args)).value as Answer;
  }
  async until<Found>(ms: number, check: () => Promise<Found>) {
    const end = Date.now() + ms;
    let last: Found | null;
    do {
      this.requireGoing();
      last = await check().catch(() => null);
      if (last) return last;
      await wait(200);
    } while (Date.now() < end);
    return null;
  }
  async waitUntilLoaded() {
    const ready = await this.until(LOADS_MS, () => this.ask(InPage.isReady));
    if (!ready) throw new FilmStopped('The page did not finish loading');
  }
  async reach(action: TargetAction) {
    let seen: ReturnType<typeof InPage.find> | null = null;
    const hit = await this.until(APPEARS_MS, async () => {
      seen = await this.ask(InPage.find, action.target, action.kind);
      return seen.missing || seen.off ? null : seen;
    });
    if (!hit && (seen as ReturnType<typeof InPage.find> | null)?.off)
      throw new FilmStopped(`“${action.target}” cannot be pressed`, `“${action.target}” stayed disabled.`);
    if (!hit)
      throw new FilmStopped(
        `“${action.target}” is not there`,
        `Nothing on the page fits “${action.target}”. What can be used there: ${((seen as { near?: string[] } | null)?.near || []).map(name => `“${name}”`).join(', ') || 'nothing'}.`,
      );
    await this.ask(InPage.scrollToTarget);
    let before: Spot | null = null;
    const spot = await this.until(4000, async () => {
      const now = await this.ask(InPage.whereIsTarget);
      const still = now && before && now.x === before.x && now.y === before.y;
      before = now;
      return still ? now : null;
    });
    if (!spot) throw new FilmStopped(`“${action.target}” did not stay in place`);
    if (spot.over && action.kind !== 'scroll')
      throw new FilmStopped(
        `Something covers “${action.target}”`,
        `“${action.target}” is covered by “${spot.over}”, so nobody could press it.`,
      );
    return { ...hit, ...spot };
  }
  async click(action: TargetAction) {
    await this.pointer.moveTo(await this.reach(action));
    await this.pointer.press();
    await wait(450);
  }
  async hover(action: TargetAction) {
    await this.pointer.moveTo(await this.reach(action));
    await wait(600);
  }
  async scroll(action: TargetAction) {
    await this.reach(action);
    await wait(500);
  }
  async type(action: FieldAction) {
    const spot = await this.reach(action);
    await this.pointer.moveTo(spot);
    await this.pointer.press();
    await this.ask(InPage.clearField);
    if (spot.password)
      return this.camera.whilePaused(() => this.tab.send('Input.insertText', { text: action.text }));
    const pace = Math.min(90, 1800 / action.text.length);
    for (const letter of action.text) {
      this.requireGoing();
      await this.tab.send('Input.insertText', { text: letter });
      await wait(pace);
    }
    await wait(350);
  }
  async press({ key }: PressAction) {
    const text = ({ Enter: '\r', Space: ' ' } as Partial<Record<Key, string>>)[key];
    const event = {
      key: key === 'Space' ? ' ' : key,
      code: key,
      windowsVirtualKeyCode: KEY_CODES[key],
    };
    await this.tab.send('Input.dispatchKeyEvent', { type: 'keyDown', ...event, text });
    await this.tab.send('Input.dispatchKeyEvent', { type: 'keyUp', ...event });
    await wait(450);
  }
  async choose(action: FieldAction) {
    await this.pointer.moveTo(await this.reach(action));
    if (!(await this.ask(InPage.chooseOption, action.text)))
      throw new FilmStopped(`“${action.text}” is not in the list`);
    await wait(500);
  }
  wait({ seconds }: WaitAction) {
    return wait(seconds * 1000);
  }
  async see({ target }: AimedAction) {
    const seen = await this.until(APPEARS_MS, () => this.ask(InPage.sees, target));
    if (!seen)
      throw new FilmStopped(
        `“${target}” never appeared`,
        `The page never showed “${target}”, so that part does not work yet or the text is different.`,
      );
    await this.ask(InPage.showSeen, target).catch(() => {});
    await wait(900);
  }
  async play(action: Action) {
    this.requireGoing();
    await (this[action.kind] as (action: Action) => Promise<unknown>)(action);
    await this.pointer.show();
  }
}
