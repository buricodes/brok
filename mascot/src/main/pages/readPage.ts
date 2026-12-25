import type { PageRead, ReadOrder } from './types.ts';

export function readPage({ path, sig, wasNumber, withParts, wanted }: ReadOrder) {
  const SKIPPED = new Set('script style noscript template svg head iframe object canvas select'.split(' '));
  const INLINE = new Set(
    'a abbr b bdi bdo cite code data del em font i ins kbd label mark q s small span strong sub sup time u var wbr'.split(
      ' ',
    ),
  );
  const TEXT_NODE = 3;
  const ELEMENT_NODE = 1;
  const isText = (node: Node): node is Text => node.nodeType === TEXT_NODE;
  const isElement = (node: Node): node is HTMLElement => node.nodeType === ELEMENT_NODE;
  const tag = (node: Node) => node.nodeName.toLowerCase();
  const oneLine = (text: string) => text.replace(/\s+/g, ' ');
  const tidy = (text: string) =>
    text
      .replace(/[\u200b-\u200d\u2060\ufeff\u00ad]/g, '')
      .split('\n')
      .map(line => oneLine(line).trim())
      .filter(Boolean)
      .join('\n');
  const isHidden = (node: Element) =>
    SKIPPED.has(tag(node)) ||
    node.hasAttribute('hidden') ||
    /display:\s*none/i.test(node.getAttribute('style') || '');

  function textOf(node: Node): string {
    if (isText(node)) return oneLine(node.data);
    if (!isElement(node) || isHidden(node)) return '';
    if (tag(node) === 'br') return '\n';
    const text = [...node.childNodes].map(textOf).join('');
    return INLINE.has(tag(node)) ? text : `\n${text}\n`;
  }
  const siblingsLike = (node: Element) =>
    [...(node.parentElement?.children ?? [])].filter(child => tag(child) === tag(node));

  function elementAt(where: string): Element | null {
    if (!where) return document.body;
    const [start = '', ...steps] = where.split('>');
    let node: Element | null =
      start === 'body' ? document.body : document.getElementById(decodeURIComponent(start.slice(1)));
    for (const step of steps) {
      if (!node) return null;
      const [name, position] = step.split(':');
      node = [...node.children].filter(child => tag(child) === name)[Number(position) - 1] || null;
    }
    return node;
  }
  const isSteadyId = (id: unknown, node: Element) =>
    typeof id === 'string' &&
    id !== '' &&
    id.length < 60 &&
    !/\d{3,}|[:\s]/.test(id) &&
    document.getElementById(id) === node;
  function pathOf(element: Element) {
    const steps: string[] = [];
    for (let node: Element | null = element; node; node = node.parentElement) {
      if (isSteadyId(node.id, node)) return ['#' + encodeURIComponent(node.id), ...steps].join('>');
      if (node === document.body) return ['body', ...steps].join('>');
      steps.unshift(`${tag(node)}:${siblingsLike(node).indexOf(node) + 1}`);
    }
    return '';
  }

  function signatureOf(node: Element) {
    const classes = [...node.classList].sort().map(name => '.' + name);
    const property = node.getAttribute('itemprop');
    return tag(node) + classes.join('') + (property ? '@' + property : '');
  }
  function find(where: string, signature: string, wasANumber: boolean) {
    const node = elementAt(where);
    if (!where || !signature || (node && signatureOf(node) === signature)) return node;
    const [name = ''] = signature.split(/[.@]/);
    const alike = /[.@]/.test(signature)
      ? [...document.body.querySelectorAll(name)].filter(other => signatureOf(other) === signature)
      : [];
    if (alike.length === 1) return alike[0];
    const isSameKind = node && tag(node) === name && /\d/.test(textOf(node)) === wasANumber;
    return isSameKind && !alike.length ? node : null;
  }

  interface Part {
    node: Element;
    text: string;
  }
  function listParts() {
    const parts: Part[] = [];
    const seen = new Set<string>();
    const hasOwnText = (node: Element) =>
      [...node.childNodes].some(child => isText(child) && child.data.trim());
    const walk = (parent: Element) => {
      for (const node of parent.children) {
        if (parts.length > 400) return;
        if (SKIPPED.has(tag(node))) continue;
        const text = hasOwnText(node) ? tidy(textOf(node)).replace(/\n/g, ' ') : '';
        if (!text || text.length >= 300) walk(node);
        else if (!seen.has(text) && node.getClientRects().length) {
          seen.add(text);
          parts.push({ node, text });
        }
      }
    };
    walk(document.body);
    return parts;
  }
  function bestMatch(parts: Part[], words: string) {
    if (!words) return null;
    const lower = (part: Part) => part.text.toLowerCase();
    const containing = parts
      .filter(part => lower(part).includes(words))
      .sort((a, b) => a.text.length - b.text.length);
    return (
      parts.find(part => lower(part) === words) ||
      containing[0] ||
      parts.find(part => part.text.length > 3 && words.includes(lower(part)))
    );
  }
  function placeOf({ node, text }: Part) {
    const range = document.createRange();
    range.selectNodeContents(node);
    const box = range.getBoundingClientRect();
    return {
      path: pathOf(node),
      sig: signatureOf(node),
      text,
      x: box.left / innerWidth,
      y: box.top / innerHeight,
      w: box.width / innerWidth,
      h: box.height / innerHeight,
    };
  }
  const isOnScreen = ({ x, y, w, h }: ReturnType<typeof placeOf>) =>
    w > 0 && h > 0 && x >= -0.01 && y >= 0 && x + w <= 1.02 && y + h <= 1;

  const socialTitle = document.querySelector<HTMLMetaElement>('meta[property="og:title"]')?.content;
  const page: PageRead = {
    url: location.href,
    title: oneLine(socialTitle || document.title || '')
      .trim()
      .slice(0, 120),
    password: [...document.querySelectorAll('input[type=password]')].some(
      field => field.getClientRects().length > 0,
    ),
    found: false,
    text: '',
  };
  let node = find(path, sig, wasNumber);
  if (withParts) {
    const parts = listParts();
    const match = bestMatch(parts, wanted);
    if (match) node = match.node;
    if (node && node !== document.body) node.scrollIntoView({ block: 'center', behavior: 'instant' });
    else scrollTo(0, 0);
    page.sig = match ? signatureOf(match.node) : '';
    page.part = match ? pathOf(match.node) : path;
    page.parts = parts.map(placeOf).filter(isOnScreen).slice(0, 70);
  }
  page.found = !!node;
  page.text = node ? tidy(textOf(node)).slice(0, 200_000) : '';
  return page;
}
