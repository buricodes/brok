import { Store } from '@/lib/Store.ts';

const MESSAGE_WORDS = '[data-words]';
const NOT_SAID = 'button';
const ROOM_ABOVE = 70;
const ROOM_BELOW = 20;

interface Search {
  words: string;
  count: number;
  at: number;
}

const canHighlight = () => typeof Highlight === 'function' && !!CSS.highlights;

export class ChatSearch extends Store<Search> {
  #found: Range[] = [];

  constructor() {
    super({ words: '', count: 0, at: 0 });
  }

  find(typed: string, shouldJump: boolean) {
    const words = typed.trim().toLowerCase();
    const isNew = words !== this.state.words;
    this.#found = words ? rangesOf(words) : [];
    const count = this.#found.length;
    const at = isNew || this.state.at >= count ? Math.max(0, count - 1) : this.state.at;
    this.#show({ words, count, at }, shouldJump);
  }

  step(by: 1 | -1) {
    const { count, at } = this.state;
    if (count) this.#show({ ...this.state, at: (at + by + count) % count }, true);
  }

  close() {
    this.#found = [];
    if (canHighlight()) {
      CSS.highlights.delete('find');
      CSS.highlights.delete('find-now');
    }
  }

  #show(search: Search, shouldJump: boolean) {
    this.set(search);
    const now = this.#found[search.at];
    if (canHighlight()) paint(this.#found, now);
    if (shouldJump && now) bringIntoView(now);
  }
}

function paint(found: Range[], now?: Range) {
  CSS.highlights.set('find', new Highlight(...found.filter(range => range !== now)));
  if (now) CSS.highlights.set('find-now', new Highlight(now));
  else CSS.highlights.delete('find-now');
}

function isSaid({ parentElement }: Node) {
  return !!parentElement?.closest(MESSAGE_WORDS) && !parentElement.closest(NOT_SAID);
}

function rangesOf(words: string) {
  const rows = document.getElementById('rows');
  const found: Range[] = [];
  if (!rows) return found;
  const texts = document.createTreeWalker(rows, NodeFilter.SHOW_TEXT, node =>
    isSaid(node) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT,
  );
  for (let node = texts.nextNode(); node; node = texts.nextNode()) {
    const text = node.nodeValue?.toLowerCase() ?? '';
    for (let at = text.indexOf(words); at >= 0; at = text.indexOf(words, at + words.length)) {
      const range = new Range();
      range.setStart(node, at);
      range.setEnd(node, at + words.length);
      found.push(range);
    }
  }
  return found;
}

function bringIntoView(range: Range) {
  const chat = document.getElementById('chat');
  if (!chat) return;
  const words = range.getBoundingClientRect();
  const view = chat.getBoundingClientRect();
  if (words.top < view.top + ROOM_ABOVE || words.bottom > view.bottom - ROOM_BELOW)
    chat.scrollTop += words.top - view.top - view.height / 2;
}
