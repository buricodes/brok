window.BrokTricks = (() => {
  const shown = new Map();
  const greeted = new Set();
  const what = t =>
    t.kind === 'site'
      ? 'A page'
      : t.kind === 'app'
        ? `Something in ${t.from || 'an app'}`
        : t.kind === 'email'
          ? 'An email'
          : t.kind === 'message'
            ? 'A message'
            : 'Something on the screen';
  function rowHtml(r) {
    const t = r.b.message.trick;
    const a = byId(cur);
    const n = esc(a?.name || 'the Bot');
    const host = esc(t.host);
    const see = shown.get(r.id) ?? t.status === 'ask';
    const fresh = Date.now() - (r.b.timestampMs || 0) < 5000 && !greeted.has(r.id);
    if (fresh) setTimeout(() => greeted.add(r.id), 1500);
    const line = {
      ask: `${t.cut ? `Brok took this part out before ${n} read it.` : `Brok told ${n} not to follow it.`} ${n} carries on with its work.`,
      blocked: `No Bot will open ${host} again.`,
      ok: `${n} may read it. It still takes no orders from it.`,
    }[t.status];
    const btn = (act, words, cls = '') =>
      `<button type="button" class="btn ${cls}" data-trick="${act}">${words}</button>`;
    return `<div class="row trk${see ? ' see' : ''}${fresh ? ' new' : ''}" data-morph="trick" data-row="${esc(r.id)}" data-st="${t.status}"><div class="trh">${face(a)}<div><h4>${esc(what(t))} tried to give ${n} orders</h4>${host ? `<p>${host}</p>` : ''}</div></div>
      <div class="trb"><div class="trq"><div${see ? '' : ' inert'}><p class="trap">“${t.before ? esc(t.before) + ' ' : ''}<mark>${esc(t.hit)}</mark>${t.after ? ' ' + esc(t.after) : ''}”</p></div></div><p class="trs" role="status">${line}</p>
      <div class="acts" data-k="${t.status}">${t.status === 'ask' ? `${t.host ? btn('block', 'Never open this site again', 'pri') : ''}${btn('ok', 'It is harmless, read on')}` : btn('undo', 'Undo')}<button type="button" class="lnk1" data-trick="see" aria-expanded="${see}">${see ? 'Hide what it said' : 'Show what it said'}</button></div></div></div>`;
  }
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-trick]');
    if (!b) return;
    const id = b.closest('[data-row]').dataset.row;
    const act = b.dataset.trick;
    if (act === 'see') {
      shown.set(id, b.getAttribute('aria-expanded') !== 'true');
      return schedule();
    }
    shown.set(id, act === 'undo');
    await api('trick', { id, act }).catch(er => toast(er.message));
  });
  return { rowHtml };
})();
