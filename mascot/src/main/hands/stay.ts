import { screen } from 'electron';
import type { AskMac, Outcome, Point } from '../native/types.ts';
import { BUSY, MOVED } from './limits.ts';

const STAYS_MS = 600;
const WATCH_EVERY_MS = 40;
const RESTING_HAND = 12;

interface StayNeeds {
  askNow: AskMac;
  giveAppBack: () => Promise<void>;
}

interface Begun {
  at: number;
  mouse: Point;
  movesMouse: boolean;
  leftAt: Point;
  pointsKeys: boolean;
}

export class Stay {
  readonly #needs: StayNeeds;
  #begun: Begun | null = null;
  #endsAt = 0;
  #watching: NodeJS.Timeout | undefined;
  #leaving: Promise<void> = Promise.resolve();
  #wasTouched = false;
  #lostPlace = false;

  constructor(needs: StayNeeds) {
    this.#needs = needs;
  }

  get isOn() {
    return !!this.#begun;
  }

  begin() {
    const mouse = screen.getCursorScreenPoint();
    this.#begun ||= { at: Date.now(), mouse, movesMouse: false, leftAt: mouse, pointsKeys: false };
  }

  noteMouse() {
    if (this.#begun) this.#begun.movesMouse = true;
  }

  notePointed(leftAt: Point) {
    if (this.#begun) Object.assign(this.#begun, { leftAt, pointsKeys: true });
  }

  async goOn(): Promise<Outcome | null> {
    clearInterval(this.#watching);
    if (!this.#isUntouched()) this.#leaveToUser();
    await this.#leaving;
    const wasTouched = this.#wasTouched;
    const lostPlace = this.#lostPlace;
    this.forget();
    if (wasTouched) return { error: BUSY };
    return lostPlace ? { error: MOVED } : null;
  }

  linger() {
    if (!this.#begun) return;
    this.#endsAt = Date.now() + STAYS_MS;
    clearInterval(this.#watching);
    this.#watching = setInterval(() => this.#watch(), WATCH_EVERY_MS);
  }

  leave() {
    clearInterval(this.#watching);
    const begun = this.#begun;
    if (!begun) return this.#leaving;
    const putsMouseBack = begun.movesMouse && !this.#hasMoved(begun, this.#needs.askNow('touched').stillMs);
    this.#begun = null;
    this.#leaving = this.#needs.giveAppBack().then(() => {
      if (putsMouseBack) this.#needs.askNow('warp', begun.mouse);
    });
    return this.#leaving;
  }

  forget() {
    this.#wasTouched = false;
    this.noteSeen();
  }

  noteSeen() {
    this.#lostPlace = false;
  }

  #hasMoved({ at, leftAt, pointsKeys }: Begun, stillMs: number) {
    if (stillMs > Date.now() - at) return false;
    if (!pointsKeys) return true;
    const mouse = screen.getCursorScreenPoint();
    return Math.hypot(mouse.x - leftAt.x, mouse.y - leftAt.y) > RESTING_HAND;
  }

  #watch() {
    if (!this.#isUntouched()) this.#leaveToUser();
    else if (Date.now() >= this.#endsAt) this.leave().catch(() => {});
  }

  #leaveToUser() {
    const { clicks, keys } = this.#needs.askNow('touched');
    this.#wasTouched = !!(clicks || keys);
    this.#lostPlace = !!this.#begun?.pointsKeys;
    this.leave().catch(() => {});
  }

  #isUntouched() {
    if (!this.#begun) return true;
    const { clicks, keys, escapes, idleMs, stillMs } = this.#needs.askNow('touched');
    const isIdle = idleMs > Date.now() - this.#begun.at;
    return !clicks && !keys && !escapes && isIdle && !this.#hasMoved(this.#begun, stillMs);
  }
}
