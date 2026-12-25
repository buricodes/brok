export interface PickedTools {
  isChatOpen: () => boolean;
  ownName: () => string;
  botName: () => string;
  writerOf: (rowId: string) => string;
  canPost: (rowId: string) => boolean;
  onPost: (rowId: string, words: string) => void;
  onQuote: (who: string, words: string) => boolean;
  onExplain: () => void;
  onNote: (note: string) => void;
}

export interface Picked {
  text: string;
  rowId: string;
  who: string;
  first: DOMRect;
  last: DOMRect;
}

const GAP = 8;
const TOP_BAR = 60;

function messageAt(node: Node | null) {
  const element = node instanceof Element ? node : node?.parentElement;
  return element?.closest('#rows [data-words]') ?? null;
}
const isOwn = (message: Element) => !!message.closest('[data-message=own]');
const rowOf = (message: Element) =>
  message.closest('[data-message]')?.querySelector<HTMLElement>('[data-quote]')?.dataset.quote ?? '';

function speakerOf(message: Element, tools: PickedTools) {
  if (isOwn(message)) return tools.ownName();
  const rowId = rowOf(message);
  return rowId ? tools.writerOf(rowId) : tools.botName();
}

export function readSelection(tools: PickedTools): Picked | null {
  const selection = getSelection();
  const text = selection?.toString().trim();
  if (!selection || !text || selection.isCollapsed || !tools.isChatOpen()) return null;
  const from = messageAt(selection.anchorNode);
  const to = messageAt(selection.focusNode);
  const message = from ?? to;
  if (!message) return null;
  const boxes = [...selection.getRangeAt(0).getClientRects()].filter(({ width }) => width > 1);
  const [first] = boxes;
  const last = boxes.at(-1);
  if (!first || !last) return null;
  const rowId = from && from === to && !isOwn(from) ? rowOf(from) : '';
  return { text, rowId, who: speakerOf(message, tools), first, last };
}

export function sideOf({ first, last }: Picked, chat: DOMRect) {
  const isAbove = first.top - GAP > chat.top + TOP_BAR;
  if (isAbove) return first.top > chat.bottom ? null : 'above';
  return last.bottom > chat.bottom || last.bottom < chat.top ? null : 'below';
}

export function placeOf({ first, last }: Picked, side: 'above' | 'below', bar: HTMLElement) {
  const { offsetWidth: width, offsetHeight: height } = bar;
  const edge = side === 'above' ? first : last;
  const left = Math.max(GAP, Math.min(innerWidth - width - GAP, edge.left + edge.width / 2 - width / 2));
  return { left, top: side === 'above' ? edge.top - height - GAP : edge.bottom + GAP };
}
