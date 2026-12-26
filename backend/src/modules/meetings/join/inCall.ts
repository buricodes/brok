import type { ChatLine, Spot } from './types.ts';

declare const brokPage: ReturnType<typeof readPage>;

export function readPage() {
  type Root = Document | ShadowRoot;
  interface Place {
    root: Root;
    x: number;
    y: number;
  }
  const places = (root: Root, x = 0, y = 0): Place[] => {
    const found: Place[] = [{ root, x, y }];
    for (const element of root.querySelectorAll('*')) {
      if (element.shadowRoot) found.push(...places(element.shadowRoot, x, y));
      if (!(element instanceof HTMLIFrameElement) || !element.contentDocument) continue;
      const box = element.getBoundingClientRect();
      found.push(...places(element.contentDocument, x + box.x, y + box.y));
    }
    return found;
  };
  const isSeen = (element: Element) => {
    const { width, height } = element.getBoundingClientRect();
    return (
      width > 4 &&
      height > 4 &&
      element.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
      !(element as HTMLButtonElement).disabled &&
      element.getAttribute('aria-disabled') !== 'true'
    );
  };
  const namesOf = (element: Element) =>
    [
      element.getAttribute('aria-label'),
      element.getAttribute('placeholder'),
      (element as HTMLInputElement).labels?.[0]?.textContent,
      element.matches('input,textarea') ? '' : (element as HTMLElement).innerText,
    ]
      .map(name => (name || '').replace(/\s+/g, ' ').trim())
      .filter(Boolean);
  const find = (selector: string, patterns: string[]): (Spot & { element: HTMLElement }) | null => {
    for (const pattern of patterns) {
      const wanted = new RegExp(pattern, 'i');
      for (const { root, x, y } of places(document))
        for (const element of root.querySelectorAll<HTMLElement>(selector)) {
          if (!isSeen(element) || !namesOf(element).some(name => wanted.test(name))) continue;
          const box = element.getBoundingClientRect();
          return { element, x: x + box.x + box.width / 2, y: y + box.y + box.height / 2 };
        }
    }
    return null;
  };
  return { places, find };
}

export function findControl(patterns: string[]): Spot | null {
  const found = brokPage.find('button,a[href],[role=button],[role=tab],input[type=submit]', patterns);
  if (!found) return null;
  found.element.scrollIntoView({ block: 'nearest' });
  return { x: found.x, y: found.y };
}

export function focusField(patterns: string[], text: string): { isWritten: boolean } | null {
  const found = brokPage.find('input:not([type=checkbox]),textarea,[contenteditable=true]', patterns);
  if (!found) return null;
  found.element.focus();
  const { value } = found.element as HTMLInputElement;
  const isWritten = (value ?? found.element.innerText).trim() === text.trim();
  if (!isWritten) found.element.ownerDocument.execCommand('selectAll');
  return { isWritten };
}

export function pageWords() {
  const words = brokPage
    .places(document)
    .map(({ root }) => (root instanceof ShadowRoot ? root.textContent : (root as Document).body?.innerText));
  return words.join('\n').replace(/[‘’]/g, "'").slice(0, 40_000);
}

export function readChat(): ChatLine[] {
  const rows = brokPage
    .places(document)
    .flatMap(({ root }) => [
      ...root.querySelectorAll<HTMLElement>(
        '[data-message-id],[data-tid=chat-pane-message],.new-chat-message__container',
      ),
    ]);
  const before = new Map<string, number>();
  return rows.slice(-40).map(row => {
    const group = row.closest<HTMLElement>(
      '[data-sender-name],.chat-item-container,[data-tid=chat-pane-item]',
    );
    const name = group?.querySelector('[data-tid=message-author-name],.chat-item__sender')?.textContent;
    const from = (group?.dataset.senderName || name || '').trim().slice(0, 60);
    const text = row.innerText.trim().slice(0, 600);
    const times = (before.get(from + text) ?? 0) + 1;
    before.set(from + text, times);
    return { id: row.dataset.messageId || `${from}|${text}|${times}`, from, text };
  });
}
