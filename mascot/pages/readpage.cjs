/* global document, location, innerWidth, innerHeight, scrollTo */

// Runs inside the website, so it cannot use anything from outside this function.
function readPage({ path, sig, wasNumber, withParts, wanted }) {
  const SKIPPED = new Set('script style noscript template svg head iframe object canvas select'.split(' '));
  const INLINE = new Set(
    'a abbr b bdi bdo cite code data del em font i ins kbd label mark q s small span strong sub sup time u var wbr'.split(
      ' ',
    ),
  );
  const TEXT_NODE = 3;
  const ELEMENT_NODE = 1;
  const tag = node => node.nodeName.toLowerCase();
  const oneLine = text => text.replace(/\s+/g, ' ');
  const tidy = text =>
    text
      .replace(/[\u200b-\u200d\u2060\ufeff\u00ad]/g, '')
      .split('\n')
      .map(line => oneLine(line).trim())
      .filter(Boolean)
      .join('\n');
  const isHidden = node =>
    SKIPPED.has(tag(node)) ||
    node.hasAttribute('hidden') ||
    /display:\s*none/i.test(node.getAttribute('style') || '');

  function textOf(node) {
    if (node.nodeType === TEXT_NODE) return oneLine(node.data);
    if (node.nodeType !== ELEMENT_NODE || isHidden(node)) return '';
    if (tag(node) === 'br') return '\n';
    const text = [...node.childNodes].map(textOf).join('');
    return INLINE.has(tag(node)) ? text : `\n${text}\n`;
  }
  const siblingsLike = node => [...node.parentElement.children].filter(child => tag(child) === tag(node));

  function elementAt(where) {
    if (!where) return document.body;
    const [start, ...steps] = where.split('>');
    let node = start === 'body' ? document.body : document.getElementById(decodeURIComponent(start.slice(1)));
    for (const step of steps) {
      if (!node) return null;
      const [name, position] = step.split(':');
      node = [...node.children].filter(child => tag(child) === name)[position - 1] || null;
    }
    return node;
  }
  const isSteadyId = (id, node) =>
    typeof id === 'string' &&
    id &&
    id.length < 60 &&
    !/\d{3,}|[:\s]/.test(id) &&
    document.getElementById(id) === node;
  function pathOf(element) {
    const steps = [];
    for (let node = element; node; node = node.parentElement) {
      if (isSteadyId(node.id, node)) return ['#' + encodeURIComponent(node.id), ...steps].join('>');
      if (node === document.body) return ['body', ...steps].join('>');
      steps.unshift(`${tag(node)}:${siblingsLike(node).indexOf(node) + 1}`);
    }
    return '';
  }

  function signatureOf(node) {
    const classes = [...node.classList].sort().map(name => '.' + name);
    const property = node.getAttribute('itemprop');
    return tag(node) + classes.join('') + (property ? '@' + property : '');
  }
  function find(where, signature, wasANumber) {
    const node = elementAt(where);
    if (!where || !signature || (node && signatureOf(node) === signature)) return node;
    const [name] = signature.split(/[.@]/);
    const alike = /[.@]/.test(signature)
      ? [...document.body.querySelectorAll(name)].filter(other => signatureOf(other) === signature)
      : [];
    if (alike.length === 1) return alike[0];
    const isSameKind = node && tag(node) === name && /\d/.test(textOf(node)) === wasANumber;
    return isSameKind && !alike.length ? node : null;
  }

  function listParts() {
    const parts = [];
    const seen = new Set();
    const hasOwnText = node =>
      [...node.childNodes].some(child => child.nodeType === TEXT_NODE && child.data.trim());
    const walk = parent => {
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
  function bestMatch(parts, words) {
    if (!words) return null;
    const lower = part => part.text.toLowerCase();
    const containing = parts
      .filter(part => lower(part).includes(words))
      .sort((a, b) => a.text.length - b.text.length);
    return (
      parts.find(part => lower(part) === words) ||
      containing[0] ||
      parts.find(part => part.text.length > 3 && words.includes(lower(part)))
    );
  }
  function placeOf({ node, text }) {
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
  const isOnScreen = ({ x, y, w, h }) =>
    w > 0 && h > 0 && x >= -0.01 && y >= 0 && x + w <= 1.02 && y + h <= 1;

  const socialTitle = document.querySelector('meta[property="og:title"]')?.content;
  const page = {
    url: location.href,
    title: oneLine(socialTitle || document.title || '')
      .trim()
      .slice(0, 120),
    password: [...document.querySelectorAll('input[type=password]')].some(
      field => field.getClientRects().length,
    ),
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

const readScript = ({ path, sig, number, withParts = false, find = '' }) =>
  `(${readPage})(${JSON.stringify({
    path: path || '',
    sig: sig || '',
    wasNumber: !!number,
    withParts,
    wanted: String(find || '')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase(),
  })})`;

module.exports = { readScript };
