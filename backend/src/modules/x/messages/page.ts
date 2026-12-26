export function talkView() {
  const find = <Kind extends HTMLElement>(...ids: string[]) =>
    document.querySelector<Kind>(ids.map(id => `[data-testid="${id}"]`).join(','));
  const box = find<HTMLTextAreaElement>('dmComposerTextInput', 'dm-composer-textarea');
  const lines = [...(box?.querySelectorAll('[data-block=true]') ?? [])].map(line => line.textContent);
  const button = find<HTMLButtonElement>('dmComposerSendButton', 'dm-composer-send-button');
  const isOff = !button || button.disabled || button.getAttribute('aria-disabled') === 'true';
  return {
    path: location.pathname,
    canMessage: !!find('sendDMFromProfile'),
    hasBox: !!box,
    written: lines.length ? lines.join('\n') : (box?.value ?? box?.innerText ?? ''),
    canSend: !isOff,
    wantsCode:
      /^\/i\/chat\/pin/.test(location.pathname) || !!document.querySelector('input[name*=passcode i]'),
  };
}

export function openTalk() {
  document.querySelector<HTMLElement>('[data-testid=sendDMFromProfile]')?.click();
}

export function focusTalkBox() {
  const box = document.querySelector<HTMLElement>(
    '[data-testid=dmComposerTextInput], [data-testid=dm-composer-textarea]',
  );
  box?.focus();
  return !!box?.contains(document.activeElement);
}

export function pressSendMessage() {
  const button = document.querySelector<HTMLButtonElement>(
    '[data-testid=dmComposerSendButton], [data-testid=dm-composer-send-button]',
  );
  if (!button || button.disabled || button.getAttribute('aria-disabled') === 'true') return false;
  button.click();
  return true;
}
