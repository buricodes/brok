const told = new Map();
const back = [];
const MIN = 60_000;
const DAY = 24 * 60 * MIN;
export const KINDS = ['blocked', 'signin', 'missing', 'error'];
const clean = (t, n) => {
  const s = String(t || '')
    .replace(/\s+/g, ' ')
    .trim();
  return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s;
};

export function tell(agentId, x) {
  const old = told.get(agentId);
  if (old?.app && !x.app) return;
  let url = '';
  try {
    const u = new URL(String(x.url || ''));
    if (/^https?:$/.test(u.protocol)) url = u.href;
  } catch {}
  told.set(agentId, {
    kind: KINDS.includes(x.kind) ? x.kind : 'error',
    what: clean(x.what, 240),
    site: clean(x.site, 60),
    url,
    app: x.app || '',
    mail: x.mail || '',
  });
}
export const forget = agentId => {
  told.delete(agentId);
};
export const take = agentId => {
  const p = told.get(agentId);
  told.delete(agentId);
  return p || null;
};
export const onBack = fn => back.push(fn);
export const isBack = x => {
  for (const fn of back) fn(x);
};

const PAUSES = [20 * MIN, 70 * MIN, 270 * MIN];
export function after(old, p, t) {
  const same = old && old.kind === p.kind && (old.app || old.site) === (p.app || p.site);
  const h = {
    ...p,
    tries: [...(same ? old.tries : []), t].slice(-8),
    since: same ? old.since : t,
    missed: same ? old.missed || 0 : 0,
  };
  const n = h.tries.length;
  h.next =
    p.kind === 'signin'
      ? t + DAY
      : p.kind === 'blocked'
        ? PAUSES[n - 1]
          ? t + PAUSES[n - 1]
          : 0
        : p.kind === 'error' && n === 1
          ? t + 5 * MIN
          : 0;
  return h;
}
export const waits = (h, t) => !!h && !!h.next && h.next > t && (h.kind !== 'error' || h.skip);
export function plan(h, regular) {
  if (!h || h.kind !== 'blocked' || h.skip || !h.next) return [];
  const out = [];
  let at = h.next;
  for (let i = h.tries.length; i < PAUSES.length; i++) {
    out.push(at);
    at += PAUSES[i];
  }
  return [...out.slice(0, 2), ...(regular && regular > (out.at(-1) || 0) ? [regular] : [])];
}
export function plainError(said) {
  const s = clean(String(said || '').replace(/^(The Bot hit an error|Claude Code exited):\s*/i, ''), 200);
  if (/overloaded|529|503|temporar/i.test(s)) return 'The AI service was too busy.';
  if (/network|ENOTFOUND|ECONN|fetch failed|timed? ?out|offline/i.test(s))
    return 'Brok could not reach the internet.';
  return s;
}
