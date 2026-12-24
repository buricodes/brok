const LIST = (v, n = 12) =>
  []
    .concat(v ?? [])
    .flatMap(x => String(x).split(/[,\n]/))
    .map(x => x.replace(/\s+/g, ' ').trim().slice(0, 80))
    .filter(Boolean)
    .slice(0, n);
const low = s =>
  String(s || '')
    .normalize('NFKC')
    .toLowerCase();
export const addressOf = from => low(String(from || '').match(/<([^<>]+)>\s*$/)?.[1] || from).trim();

export function clean(x) {
  if (!x) return null;
  const w = typeof x === 'string' ? JSON.parse(x) : x;
  const out = {};
  if (w.known) out.known = true;
  const from = LIST(w.from);
  const about = LIST(w.about);
  if (from.length) out.from = from;
  if (about.length) out.about = about;
  if (w.file) out.file = true;
  return Object.keys(out).length ? out : null;
}
const word = (text, w) => {
  const t = low(text);
  const k = low(w);
  if (!k) return false;
  for (let i = t.indexOf(k); i >= 0; i = t.indexOf(k, i + 1))
    if (!/[\p{L}\p{N}]/u.test(t[i - 1] || ' ') || !/^[\p{L}\p{N}]/u.test(k)) return true;
  return false;
};
export function mail(w, m, known) {
  if (!w) return true;
  const who = addressOf(m.from);
  if (w.known && known && !known.has(who)) return false;
  if (
    w.from &&
    !w.from.some(f => {
      const k = low(f).replace(/^@/, '');
      return k.includes('@')
        ? who === k
        : /^[\w-]+(\.[\w-]+)+$/.test(k)
          ? who.endsWith('@' + k) || who.endsWith('.' + k)
          : word(m.from, k);
    })
  )
    return false;
  if (w.file && m.file === false) return false;
  return !w.about || w.about.some(k => word(`${m.subject} ${m.snippet || ''}`, k));
}
export const call = (w, text) => !w?.about || w.about.some(k => word(text, k));
const or = l => (l.length > 1 ? `${l.slice(0, -1).join(', ')} or ${l.at(-1)}` : l[0]);
export const say = w =>
  !w
    ? ''
    : [
        w.from ? `from ${or(w.from)}` : w.known ? 'from someone you have written to' : '',
        w.file ? 'with a file' : '',
        w.about ? `about ${or(w.about.map(a => `“${a}”`))}` : '',
      ]
        .filter(Boolean)
        .join(', ');
