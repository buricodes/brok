const MONEY = /[£$€¥₹₩₺₽]|\b(USD|EUR|GBP|INR|JPY|CAD|AUD|CHF|SEK|NOK|DKK|PLN|Rs\.?)\b/i;
const NUM = /\d[\d.,'’\u00a0\u202f ]*\d|\d/;
export function numberIn(text) {
  const near = new RegExp(
    `(?:${MONEY.source})\\s*(${NUM.source})|(${NUM.source})\\s*(?:${MONEY.source})`,
    'i',
  ).exec(text);
  const hit = near ? near[0] : NUM.exec(text)?.[0];
  if (!hit) return null;
  let s = NUM.exec(hit)[0].replace(/[\s'’\u00a0\u202f]/g, '');
  const dot = s.lastIndexOf('.');
  const comma = s.lastIndexOf(',');
  if (dot >= 0 && comma >= 0)
    s = dot > comma ? s.replaceAll(',', '') : s.replaceAll('.', '').replace(',', '.');
  else if (comma >= 0)
    s = /^\d{1,3}(,\d{2,3})*,\d{3}$/.test(s)
      ? s.replaceAll(',', '')
      : s.replace(',', '.').replaceAll(',', '');
  else if (dot >= 0 && /^\d{1,3}(\.\d{3})+$/.test(s) && (/€|EUR/i.test(text) || s.split('.').length > 2))
    s = s.replaceAll('.', '');
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : null;
}
export const isMoney = t => MONEY.test(t) && numberIn(t) !== null;
export const shape = l => l.replace(/\d+/g, '#').toLowerCase();
const lines = (t, skip) =>
  String(t)
    .split('\n')
    .filter(l => l && !skip.has(shape(l)));
export function differ(from, to, noisy = []) {
  const skip = new Set(noisy);
  const a = lines(from, skip);
  const b = lines(to, skip);
  const had = new Set(a);
  const has = new Set(b);
  return { gone: a.filter(l => !has.has(l)), added: b.filter(l => !had.has(l)) };
}
export function noise(a, b) {
  const d = differ(a, b);
  return [...new Set([...d.gone, ...d.added].map(shape))].slice(0, 200);
}

export const NEEDS_VALUE = ['below', 'above', 'has', 'lacks'];
export const CONDS = ['any', 'big', 'lower', 'higher', 'below', 'above', 'has', 'lacks', 'new'];
const holds = (cond, text) => {
  const n = numberIn(text);
  const v = String(cond.value ?? '').toLowerCase();
  const low = text.toLowerCase();
  return cond.is === 'below'
    ? n !== null && n < Number(cond.value)
    : cond.is === 'above'
      ? n !== null && n > Number(cond.value)
      : cond.is === 'has'
        ? low.includes(v)
        : cond.is === 'lacks'
          ? !low.includes(v)
          : false;
};
export function judge({ cond, seen, noisy }, now) {
  if (now.items && (cond.is === 'new' || !seen.text)) {
    const known = new Set(seen.keys || []);
    const fresh = now.items.filter(i => !known.has(i.key));
    return {
      moved: fresh.length > 0,
      tell: fresh.length > 0,
      added: fresh.map(i => i.text),
      gone: [],
      met: false,
    };
  }
  const d = differ(seen.text || '', now.text, noisy);
  const moved = d.gone.length + d.added.length > 0;
  if (['below', 'above', 'has', 'lacks'].includes(cond.is)) {
    const met = holds(cond, now.text);
    return { ...d, moved, met, tell: met && !seen.met };
  }
  if (['lower', 'higher'].includes(cond.is)) {
    const a = numberIn(seen.text || '');
    const b = numberIn(now.text);
    return {
      ...d,
      moved,
      met: false,
      blind: b === null,
      tell: a !== null && b !== null && (cond.is === 'lower' ? b < a : b > a),
    };
  }
  if (cond.is === 'big') {
    const size = [...d.gone, ...d.added].join('').length;
    return { ...d, moved, met: false, tell: moved && size >= 120 };
  }
  return { ...d, moved, met: false, tell: moved };
}
export const starts = (cond, text) => (NEEDS_VALUE.includes(cond.is) ? holds(cond, text) : false);

const KEY = ['identifier', 'id', 'url', 'key', 'uuid', 'number'];
const LABEL = ['title', 'name', 'subject', 'summary', 'identifier', 'text', 'description'];
const pick = (o, names) => {
  for (const n of names) {
    const v = o[n];
    if ((typeof v === 'string' && v.trim()) || typeof v === 'number') return String(v);
    if (v && typeof v === 'object' && typeof v.name === 'string') return v.name;
  }
  return '';
};
export function itemsIn(value) {
  let v = value;
  if (typeof v === 'string') {
    const s = v.trim();
    if (!/^[[{]/.test(s)) return null;
    try {
      v = JSON.parse(s);
    } catch {
      return null;
    }
  }
  let best = null;
  let left = 4000;
  const walk = (x, deep) => {
    if (!x || typeof x !== 'object' || deep > 6 || left-- < 0) return;
    if (Array.isArray(x)) {
      const objs = x.filter(o => o && typeof o === 'object' && !Array.isArray(o));
      const named = objs.filter(o => pick(o, KEY));
      if (x.length && named.length >= x.length * 0.8 && (!best || deep < best.deep))
        best = { deep, list: named };
      if (!x.length && deep <= 2 && !best) best = { deep: 9, list: [] };
    }
    for (const y of Object.values(x)) walk(y, deep + 1);
  };
  walk(v, 0);
  return (
    best &&
    best.list
      .slice(0, 500)
      .map(o => ({ key: pick(o, KEY), text: pick(o, LABEL).replace(/\s+/g, ' ').slice(0, 200) }))
  );
}
