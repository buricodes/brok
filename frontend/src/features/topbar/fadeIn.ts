const latest = new WeakMap<Element, Animation>();

export function fadeIn(element: Element | null) {
  if (!element) return;
  latest.get(element)?.cancel();
  const fade = element.animate([{ opacity: 0 }, { opacity: 1 }], {
    duration: 220,
    easing: 'cubic-bezier(.23,1,.32,1)',
  });
  latest.set(element, fade);
}
