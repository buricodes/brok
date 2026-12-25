const LONGEST_WORDS = 90;

function stepTo(element: Element) {
  const siblings = [...(element.parentElement?.children ?? [])].filter(
    ({ localName }) => localName === element.localName,
  );
  if (siblings.length < 2) return element.localName;
  return `${element.localName}:${siblings.indexOf(element) + 1}`;
}

export function pathTo(target: Element) {
  const steps: string[] = [];
  for (
    let element: Element | null = target;
    element && element !== document.body;
    element = element.parentElement
  ) {
    if (element.id && document.getElementById(element.id) === element) {
      steps.unshift(`#${element.id}`);
      break;
    }
    steps.unshift(stepTo(element));
  }
  return steps.join('>') || 'body';
}

export function wordsOf(element: Element) {
  const words =
    (element as HTMLElement).innerText ||
    element.getAttribute('aria-label') ||
    element.getAttribute('alt') ||
    '';
  return words.replace(/\s+/g, ' ').trim().slice(0, LONGEST_WORDS);
}

export function boxOf(element: Element) {
  const { x, y, width, height } = element.getBoundingClientRect();
  return { x, y, w: width, h: height };
}

export function elementUnder(event: Event): Element {
  const [first] = event.composedPath();
  const element = first instanceof Element ? first : first instanceof Node ? first.parentElement : null;
  const whole = element?.closest('svg') ?? element;
  return whole && whole !== document.documentElement ? whole : document.body;
}
