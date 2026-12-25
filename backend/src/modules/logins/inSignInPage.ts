export interface LoginFields {
  user: HTMLInputElement | null;
  pass: HTMLInputElement | null;
  many: boolean;
  fresh: boolean;
  code: boolean;
  press: HTMLElement | null;
}

function listControls(root: Document | ShadowRoot, found: HTMLInputElement[] = []) {
  for (const element of root.querySelectorAll('*')) {
    if (element.matches('input,button,[role=button]')) found.push(element as HTMLInputElement);
    if (element.shadowRoot) listControls(element.shadowRoot, found);
  }
  return found;
}

function isUsable(control: HTMLInputElement) {
  const { width, height } = control.getBoundingClientRect();
  const { visibility, display, opacity } = getComputedStyle(control);
  return (
    width > 8 &&
    height > 8 &&
    visibility !== 'hidden' &&
    display !== 'none' &&
    Number(opacity) > 0.05 &&
    !control.disabled &&
    !control.readOnly &&
    control.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) !== false
  );
}

function wordsAbout(field: HTMLInputElement) {
  const { autocomplete, name, id, placeholder, labels } = field;
  const label = field.getAttribute('aria-label');
  return [autocomplete, name, id, placeholder, label, labels?.[0]?.textContent].join(' ').toLowerCase();
}

function wantsCode(field: HTMLInputElement) {
  return /one-time-code|\b(otp|2fa|totp|mfa)\b|verification code|security code|auth(entication)? code/.test(
    wordsAbout(field),
  );
}

function likelyUser(field: HTMLInputElement) {
  const words = wordsAbout(field);
  return (
    (/\b(username|email)\b/.test(field.autocomplete) ? 4 : 0) +
    (field.type === 'email' ? 3 : 0) +
    (/user|e-?mail|login|account|identifier|phone/.test(words) ? 2 : 0) -
    (/search|query|newsletter|coupon|\bq\b/.test(words) ? 5 : 0)
  );
}

function findUserField(texts: HTMLInputElement[], password?: HTMLInputElement) {
  const isBefore = (field: HTMLInputElement) =>
    field.form === password!.form && field.compareDocumentPosition(password!) & 4;
  const candidates = texts.filter(field => (password ? isBefore(field) : likelyUser(field) > 0));
  return candidates.sort((one, other) => likelyUser(other) - likelyUser(one))[0] || null;
}

function findButton(controls: HTMLInputElement[], form?: HTMLFormElement | null) {
  const buttons = controls
    .filter(
      control =>
        control.tagName === 'BUTTON' ||
        control.getAttribute('role') === 'button' ||
        control.type === 'submit',
    )
    .filter(button => !form || button.form === form);
  const saysSignIn = (button: HTMLInputElement) =>
    /^(sign ?in|log ?in|continue|next|submit|anmelden|einloggen|weiter|connexion|se connecter|suivant)\b/i.test(
      (button.value || button.textContent || button.getAttribute('aria-label') || '').trim(),
    );
  return buttons.find(saysSignIn) || buttons.find(({ type }) => type === 'submit') || null;
}

function readSignIn(): LoginFields {
  const controls = listControls(document).filter(isUsable);
  const inputs = controls.filter(({ tagName }) => tagName === 'INPUT');
  const passwords = inputs.filter(({ type }) => type === 'password');
  const texts = inputs.filter(({ type }) => ['text', 'email', 'tel', ''].includes(type));
  const [password] = passwords;
  const user = findUserField(texts, password);
  return {
    user,
    pass: password || null,
    many: passwords.length > 1,
    fresh: !!password && /new-password/.test(password.autocomplete),
    code: !password && texts.some(wantsCode),
    press: findButton(controls, (password || user)?.form),
  };
}

function focusedField() {
  let focused = document.activeElement;
  while (focused?.shadowRoot?.activeElement) focused = focused.shadowRoot.activeElement;
  return focused;
}

const SENT_ALONG = [
  listControls,
  isUsable,
  wordsAbout,
  wantsCode,
  likelyUser,
  findUserField,
  findButton,
  readSignIn,
  focusedField,
];

export const PREPARE_PAGE = `(function () {
  if (globalThis.brokLook) return;
  ${SENT_ALONG.map(String).join('\n  ')}
  globalThis.brokLook = readSignIn;
  globalThis.brokAt = focusedField;
})()`;

export function describeFields() {
  const { user, pass, many, fresh, code } = brokLook!();
  return { user: !!user, pass: !!pass, many, fresh, code, title: document.title };
}

export function focusField(which: 'user' | 'pass') {
  const field = brokLook!()[which];
  if (!field) return false;
  field.focus();
  field.select?.();
  return brokAt!() === field;
}

export function hasLength(which: 'user' | 'pass', length: number) {
  const field = brokLook!()[which];
  return !!field && field.value.length === length;
}

export function pressButton() {
  brokLook!().press?.click();
}

export function clearPassword() {
  const field = brokLook!().pass;
  if (!field?.value) return;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(field, '');
  field.dispatchEvent(new Event('input', { bubbles: true }));
}
