import { Store } from '@/lib/Store.ts';
import type { MaybeItem, MenuItem, MenuRequest } from './ContextMenus.ts';

export interface MenuPageContent {
  key: number;
  title: string;
  items: MenuItem[];
  way: -1 | 0 | 1;
}
interface DeskState {
  page: MenuPageContent;
  oldPage: MenuPageContent | null;
  hot: number;
  sure: number;
  chosen: number;
  isByKey: boolean;
}

const TYPING_MS = 700;
const NOTHING = { hot: -1, sure: -1, chosen: -1, isByKey: false };

const shownItems = (items: MaybeItem[]) => items.filter(item => !!item);

export class MenuDesk extends Store<DeskState> {
  #trail: Pick<MenuPageContent, 'items' | 'title'>[] = [];
  #typed = '';
  #typedAt = 0;
  #leave: () => void;

  constructor({ title = '', items }: MenuRequest, leave: () => void) {
    super({ page: { key: 0, title, items: shownItems(items), way: 0 }, oldPage: null, ...NOTHING });
    this.#leave = leave;
  }

  get canGoBack() {
    return this.#trail.length > 0;
  }
  get isDone() {
    return this.state.chosen >= 0;
  }

  light(hot: number, isByKey = false) {
    if (hot === this.state.hot || this.isDone) return;
    const sure = this.state.sure === hot ? hot : -1;
    this.set({ ...this.state, hot, sure, isByKey });
  }

  leaveRows = () => {
    if (this.state.sure < 0) this.light(-1);
  };

  choose(index: number) {
    const item = this.state.page.items[index];
    if (this.isDone || !item || item.off) return;
    this.light(index);
    if (item.sub) return this.#openSub(item, item.sub());
    if (item.risky && this.state.sure !== index) return this.set({ ...this.state, sure: index });
    this.set({ ...this.state, chosen: index });
  }

  goBack = () => {
    const before = this.#trail.pop();
    if (before) this.#show(before.items, before.title, -1);
  };

  dropOldPage = () => this.set({ ...this.state, oldPage: null });

  press(event: KeyboardEvent) {
    const { key, metaKey, ctrlKey, repeat } = event;
    event.stopPropagation();
    if (this.isDone) return event.preventDefault();
    const action = this.#actionFor(key, repeat);
    if (action) action();
    else if (key.length === 1 && !metaKey && !ctrlKey) this.#findTyped(key.toLowerCase());
    else return;
    event.preventDefault();
  }

  #actionFor(key: string, isRepeated: boolean) {
    const { hot, page } = this.state;
    const count = page.items.length;
    const choose = () => {
      if (!isRepeated) this.choose(hot);
    };
    const actions: Record<string, () => void> = {
      ArrowDown: () => this.light(hot < 0 ? 0 : (hot + 1) % count, true),
      ArrowUp: () => this.light(hot <= 0 ? count - 1 : hot - 1, true),
      Home: () => this.light(0, true),
      End: () => this.light(count - 1, true),
      Enter: choose,
      ' ': choose,
      ArrowRight: () => page.items[hot]?.sub && this.choose(hot),
      ArrowLeft: this.goBack,
      Escape: () => (this.canGoBack ? this.goBack() : this.#leave()),
      Tab: this.#leave,
    };
    return Object.hasOwn(actions, key) ? actions[key] : undefined;
  }

  #findTyped(letter: string) {
    const now = Date.now();
    this.#typed = now - this.#typedAt < TYPING_MS ? this.#typed + letter : letter;
    this.#typedAt = now;
    const found = this.state.page.items.findIndex(({ label }) => label.toLowerCase().startsWith(this.#typed));
    if (found >= 0) this.light(found, true);
  }

  #openSub(item: MenuItem, items: MaybeItem[]) {
    const { title, items: before } = this.state.page;
    this.#trail.push({ title, items: before });
    this.#show(shownItems(items), item.subTitle || item.label, 1);
  }

  #show(items: MenuItem[], title: string, way: -1 | 1) {
    const { page } = this.state;
    this.set({ page: { key: page.key + 1, title, items, way }, oldPage: page, ...NOTHING });
  }
}
