import type { Action, FoundTarget, MissingTarget, Spot } from './types.ts';

interface PageElement extends HTMLElement {
  type?: string;
  value?: string;
  placeholder?: string;
  alt?: string;
  name?: string;
  disabled?: boolean;
  labels?: Iterable<HTMLLabelElement> | null;
  options?: HTMLOptionsCollection;
  select?(): void;
}
interface DrawnPointer {
  host: HTMLElement;
  shadow: ShadowRoot;
  arrow: HTMLElement;
}
declare global {
  var brokFilmTarget: PageElement;
  var brokFilmPointer: DrawnPointer | undefined;
}

export function find(target: string, kind: Action['kind']): FoundTarget | MissingTarget {
  const all = (root: Document | ShadowRoot, found: PageElement[] = []) => {
    for (const element of root.querySelectorAll<PageElement>('*')) {
      found.push(element);
      if (element.shadowRoot) all(element.shadowRoot, found);
    }
    return found;
  };
  const isShown = (element: PageElement) => {
    const box = element.getBoundingClientRect();
    return (
      box.width > 1 &&
      box.height > 1 &&
      element.checkVisibility({ opacityProperty: true, visibilityProperty: true })
    );
  };
  const tidy = (text: unknown) =>
    String(text || '')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  const isField = (element: PageElement) =>
    element.matches('input:not([type=hidden]),textarea,select,[contenteditable]');
  const isControl = (element: PageElement) =>
    isField(element) ||
    element.matches('a,button,summary,label,[role=button],[role=link],[role=tab],[role=option],[onclick]') ||
    /^menuitem/.test(element.getAttribute('role') || '');
  const wordsOn = (element: PageElement) =>
    isField(element) && !/^(submit|button)$/.test(element.type!) ? [] : [element.innerText, element.value];
  const namesOf = (element: PageElement) =>
    [
      ...wordsOn(element),
      element.getAttribute('aria-label'),
      element.placeholder,
      ...[...(element.labels || [])].map(label => label.textContent),
      element.title,
      element.alt,
      element.name,
      element.id,
    ]
      .map(tidy)
      .filter(Boolean);

  const css = /^css:/.test(target) ? target.slice(4) : /^[#.[]/.test(target) ? target : '';
  const everything = all(document);
  let hit: PageElement | null | undefined = null;
  if (css) {
    try {
      hit = everything.find(element => element.matches(css) && isShown(element));
    } catch {
      return { missing: true, near: [] };
    }
  } else {
    const wanted = tidy(target);
    const shown = everything.filter(isShown);
    const fits = kind === 'type' || kind === 'choose' ? isField : isControl;
    const controls = shown.filter(fits);
    const exact = (element: PageElement) => namesOf(element).includes(wanted);
    const partly = (element: PageElement) => namesOf(element).some(name => name.includes(wanted));
    const smallest = (list: PageElement[]) => list.sort((a, b) => a.innerText.length - b.innerText.length)[0];
    hit = controls.find(exact) || controls.find(partly);
    if (!hit && fits === isControl) {
      const texts = shown.filter(element => tidy(element.innerText).includes(wanted));
      hit = smallest(texts);
    }
  }
  if (!hit) {
    const near = everything
      .filter(element => isControl(element) && isShown(element))
      .map(element => namesOf(element)[0])
      .filter(Boolean);
    return { missing: true, near: [...new Set(near)].slice(0, 25).map(name => name!.slice(0, 40)) };
  }
  globalThis.brokFilmTarget = hit;
  return { password: hit.type === 'password', off: !!hit.disabled };
}

export function scrollToTarget() {
  const element = globalThis.brokFilmTarget;
  const box = element.getBoundingClientRect();
  const margin = 90;
  if (box.top < margin || box.bottom > innerHeight - margin)
    element.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

export function whereIsTarget() {
  const element = globalThis.brokFilmTarget;
  if (!element?.isConnected) return null;
  const box = element.getBoundingClientRect();
  const x = Math.min(innerWidth - 2, Math.max(2, box.x + Math.min(box.width / 2, 260)));
  const y = Math.min(innerHeight - 2, Math.max(2, box.y + Math.min(box.height / 2, 200)));
  let top = document.elementFromPoint(x, y) as PageElement | null;
  while (top?.shadowRoot?.elementFromPoint(x, y) && top.shadowRoot.elementFromPoint(x, y) !== top)
    top = top.shadowRoot.elementFromPoint(x, y) as PageElement | null;
  const label = [...(element.labels || [])].some(each => each.contains(top));
  const reaches = !top || element.contains(top) || top.contains(element) || label;
  const over = reaches
    ? ''
    : (top!.innerText || top!.id || top!.tagName).replace(/\s+/g, ' ').trim().slice(0, 60);
  return { x: Math.round(x), y: Math.round(y), over };
}

export function clearField() {
  const element = globalThis.brokFilmTarget;
  element.focus();
  if (element.select) element.select();
  else getSelection()!.selectAllChildren(element);
}

export function chooseOption(wanted: string) {
  const element = globalThis.brokFilmTarget;
  const tidy = (text: string) => text.replace(/\s+/g, ' ').trim().toLowerCase();
  const option = [...(element.options || [])].find(
    each => tidy(each.text) === tidy(wanted) || each.value === wanted,
  );
  if (!option) return false;
  element.value = option.value;
  element.dispatchEvent(new Event('input', { bubbles: true }));
  element.dispatchEvent(new Event('change', { bubbles: true }));
  return true;
}

export function sees(wanted: string) {
  const tidy = (text: string) => text.replace(/\s+/g, ' ').trim().toLowerCase();
  const textOf = (root: PageElement): string =>
    [
      root.innerText || '',
      ...[...root.querySelectorAll<PageElement>('*')]
        .filter(each => each.shadowRoot)
        .map(each => shadowText(each.shadowRoot!)),
    ].join(' ');
  const shadowText = (shadow: ShadowRoot): string =>
    ([...shadow.children] as PageElement[]).map(textOf).join(' ');
  return !!document.body && tidy(textOf(document.body)).includes(tidy(wanted));
}

export function showSeen(wanted: string) {
  const tidy = (text: string) => text.replace(/\s+/g, ' ').trim().toLowerCase();
  const hit = [...document.querySelectorAll<PageElement>('body *')]
    .filter(each => each.checkVisibility() && tidy(each.innerText || '').includes(tidy(wanted)))
    .at(-1);
  const box = hit?.getBoundingClientRect();
  if (box && (box.top < 0 || box.bottom > innerHeight))
    hit!.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

export function isReady() {
  return document.readyState === 'complete' && !!document.body;
}

export function drawPointer(face: string, from: Spot, to: Spot, ms: number, press: string) {
  let pointer = globalThis.brokFilmPointer;
  if (!pointer?.host.isConnected) {
    const host = document.createElement('brok-pointer');
    host.setAttribute('aria-hidden', 'true');
    host.popover = 'manual';
    const important = { all: 'initial', position: 'fixed', inset: 'auto', left: '0', top: '0' };
    const plain = { width: '0', height: '0', overflow: 'visible', border: '0', padding: '0', margin: '0' };
    const still = { 'pointer-events': 'none', 'z-index': '2147483647', background: 'none' };
    for (const [name, value] of Object.entries({ ...important, ...plain, ...still }))
      host.style.setProperty(name, value, 'important');
    const shadow = host.attachShadow({ mode: 'closed' });
    const arrow = document.createElement('div');
    arrow.innerHTML = face;
    arrow.style.cssText = 'position:absolute;left:0;top:0;width:100px;height:100px';
    shadow.append(arrow);
    document.documentElement.append(host);
    pointer = globalThis.brokFilmPointer = { host, shadow, arrow };
  }
  const { host, shadow, arrow } = pointer;
  if (host.matches(':popover-open')) host.hidePopover();
  host.showPopover();
  const place = (spot: Spot) => `translate(${spot.x}px, ${spot.y}px)`;
  arrow.style.transform = place(to);
  if (ms)
    arrow.animate([{ transform: place(from) }, { transform: place(to) }], {
      duration: ms,
      easing: 'cubic-bezier(.6,0,.2,1)',
    });
  if (!press) return;
  const ring = document.createElement('div');
  ring.style.cssText = `position:absolute;left:${to.x - 26}px;top:${to.y - 26}px;width:46px;height:46px;border:3px solid ${press};border-radius:50%`;
  shadow.append(ring);
  ring.animate(
    [
      { transform: 'scale(.3)', opacity: 1 },
      { transform: 'scale(1.25)', opacity: 0 },
    ],
    { duration: 520, easing: 'ease-out', fill: 'both' },
  ).onfinish = () => ring.remove();
}
