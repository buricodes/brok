export function look() {
  const find = (selector: string) => document.querySelector(selector);
  const page = location.pathname;
  const profile = find('[data-testid=AppTabBar_Profile_Link]')?.getAttribute('href') || '';
  return {
    host: location.hostname,
    path: page,
    me: profile.replace(/^\//, ''),
    signedOut: /^\/(i\/flow\/)?login\b/.test(page) || !!find('[data-testid=loginButton]'),
    checkpoint:
      /^\/(account\/access|i\/flow\/(?!login|single_sign_on)|login\/(error|check))/.test(page) ||
      !!find('iframe[src*="arkose"], #arkose_iframe'),
    gone:
      !!find('[data-testid=error-detail]') || !!find('[data-testid=primaryColumn] [data-testid=emptyState]'),
    textBoxes: document.querySelectorAll('[data-testid^=tweetTextarea_][contenteditable=true]').length,
    notice: (find('[data-testid=toast]')?.textContent || '').trim().slice(0, 200),
  };
}

export function hasTextBox(index: number) {
  return !!document.querySelector(`[data-testid=tweetTextarea_${index}][contenteditable=true]`);
}

export function focusTextBox(index: number) {
  const box = document.querySelector<HTMLElement>(
    `[data-testid=tweetTextarea_${index}][contenteditable=true]`,
  );
  if (!box) return false;
  box.scrollIntoView({ block: 'center' });
  box.focus();
  return box.contains(document.activeElement);
}

export function readTextBox(index: number) {
  const box = document.querySelector<HTMLElement>(
    `[data-testid=tweetTextarea_${index}][contenteditable=true]`,
  );
  if (!box) return null;
  const lines = [...box.querySelectorAll('[data-block=true]')];
  return lines.length ? lines.map(line => line.textContent).join('\n') : box.innerText;
}

export function countAttachments() {
  const inside = ['[aria-label]', 'img', 'video'].map(part => `[data-testid=attachments] ${part}`);
  return document.querySelectorAll(inside.join(', ')).length;
}

export function findFileInput(index: number) {
  let area = document.querySelector(`[data-testid=tweetTextarea_${index}]`);
  while (area) {
    const inputs = area.querySelectorAll('input[type=file][data-testid=fileInput]');
    if (inputs.length) return inputs.length === 1 ? inputs[0] : null;
    area = area.parentElement;
  }
  return null;
}

export function addThreadPost() {
  const dialog = document.querySelector('[role=dialog]') || document;
  dialog.querySelector<HTMLElement>('[data-testid=addButton]')?.click();
}

export function postButton(press: boolean) {
  const dialog = document.querySelector('[role=dialog]') || document;
  const button = dialog.querySelector<HTMLButtonElement>(
    '[data-testid=tweetButton], [data-testid=tweetButtonInline]',
  );
  if (!button || button.disabled || button.getAttribute('aria-disabled') === 'true') return false;
  if (press) button.click();
  return true;
}

export function writerOf(postId: string) {
  const post = [...document.querySelectorAll('article[data-testid=tweet]')].find(article =>
    article.querySelector(`a[href*="/status/${postId}"] time`),
  );
  if (!post) return null;
  return (post.querySelector('[data-testid=User-Name] a[href^="/"]')?.getAttribute('href') || '').slice(1);
}

export function numbersOf(postId: string) {
  const post = [...document.querySelectorAll('article[data-testid=tweet]')].find(article =>
    article.querySelector(`a[href*="/status/${postId}"] time`),
  );
  if (!post) return null;
  const read = (selector: string) => {
    const element = post.querySelector(selector);
    if (!element) return null;
    const label = element.getAttribute('aria-label') || element.textContent;
    return Number(label.replace(/[.,\u202f\u00a0](?=\d{3})/g, '').match(/\d+/)?.[0] || 0);
  };
  return {
    likes: read('[data-testid=like], [data-testid=unlike]'),
    replies: read('[data-testid=reply]'),
    views: read('a[href$="/analytics"]'),
  };
}
