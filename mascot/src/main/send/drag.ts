import type { Display, Point } from 'electron';
import type { AskMac } from '../native/types.ts';

const EVERY_MS = 90;
const LINGER_MS = 700;
const OPENS = { across: 260, down: 90 };
const STAYS = { across: 380, down: 230 };

export interface DragNeeds {
  kit: AskMac;
  screen: { getCursorScreenPoint(): Point };
  display: () => Pick<Display, 'bounds'>;
  enabled: () => boolean;
  blocked: () => boolean;
  started: (at: Point) => void;
  near: () => void;
  away: () => void;
}

class DragWatch {
  readonly #needs: DragNeeds;
  #known: number | undefined | null = null;
  #isDragging = false;
  #isNear = false;
  #wasDown = false;
  #leaving: NodeJS.Timeout | undefined;

  constructor(needs: DragNeeds) {
    this.#needs = needs;
  }

  leave() {
    clearTimeout(this.#leaving);
    if (!this.#isNear) return;
    this.#isNear = false;
    this.#needs.away();
  }

  check() {
    const { kit, enabled, near } = this.#needs;
    if (!enabled()) return this.leave();
    if (this.#known === null) this.#known = kit('dragState', { count: true }).count;
    const now = kit('dragState');
    if (!now.down) return this.#released();
    this.#wasDown = true;
    if (!this.#isDragging && !this.#starts(now)) return;
    const isOver = this.#isOver(this.#isNear ? STAYS : OPENS);
    if (!isOver) return this.leave();
    if (this.#isNear) return;
    this.#isNear = true;
    near();
  }

  #starts({ count, useful }: { count?: number; useful?: boolean }) {
    const { blocked, started, screen } = this.#needs;
    if (count === this.#known || !useful || blocked()) return false;
    this.#isDragging = true;
    started(screen.getCursorScreenPoint());
    return true;
  }

  #released() {
    if (!this.#wasDown) return;
    this.#known = this.#needs.kit('dragState', { count: true }).count;
    this.#wasDown = false;
    if (!this.#isDragging) return;
    this.#isDragging = false;
    if (this.#isNear) this.#leaving = setTimeout(() => this.leave(), LINGER_MS);
  }

  #isOver({ across, down }: typeof OPENS) {
    const { x, y } = this.#needs.screen.getCursorScreenPoint();
    const { bounds } = this.#needs.display();
    const middle = bounds.x + bounds.width / 2;
    return Math.abs(x - middle) <= across && y >= bounds.y - 1 && y <= bounds.y + down;
  }
}

export function createDragWatch(needs: DragNeeds) {
  const watch = new DragWatch(needs);
  const timer = setInterval(() => {
    try {
      watch.check();
    } catch {}
  }, EVERY_MS);
  return { dropped: () => watch.leave(), stop: () => clearInterval(timer) };
}
