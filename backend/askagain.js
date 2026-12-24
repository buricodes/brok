window.BrokAskAgain = (() => {
  const { esc } = Kit;
  const SAY = { once: 'once, after a few hours', daily: 'every day until you answer', never: 'never' };
  const NEXT = { once: 'daily', daily: 'never', never: 'once' };
  const gap = ms => {
    const h = Math.round(ms / 36e5);
    return h < 1
      ? 'A little later'
      : h < 24
        ? `${{ 1: 'One hour', 2: 'Two hours', 3: 'Three hours', 4: 'Four hours', 5: 'Five hours', 6: 'Six hours' }[h] || `${h} hours`} later`
        : h < 48
          ? 'The next day'
          : `${Math.round(h / 24)} days later`;
  };
  const btn = (v, html, cls = '', off) =>
    `<button type="button" class="${cls}" data-again="${v}"${off ? ' disabled' : ''}>${html}</button>`;
  function rowHtml(r) {
    const g = r.b.message.again;
    const a = byId(r.b.agentId || cur) || { name: 'Bot' };
    const n = esc(a.name);
    const at = r.b.timestampMs || Date.now();
    const fresh = Date.now() - at < 6000;
    const o = g.options[g.chose];
    const head = (t, p) =>
      `<h4 data-k="h${esc(t)}">${esc(t)}</h4>${p ? `<p data-k="p${esc(p)}">${esc(p)}</p>` : ''}`;
    const body =
      g.status === 'ask'
        ? `${head(g.title, g.text)}${g.options.length ? `<div class="agl" data-k="l">${g.options.map((x, i) => btn(i, `<b>${esc(x.label)}</b>${x.note ? `<small>${esc(x.note)}</small>` : ''}`)).join('')}${g.pick >= 0 ? btn('you', `<b>You choose</b><small>I would take ${esc(g.options[g.pick].label)}</small>`) : ''}</div>` : ''}<div class="agf" data-k="f">${g.options.length ? '' : btn('type', 'Answer', 'btn pri')}${btn('leave', 'Not now', 'mclk')}</div>
        <p class="agh" data-k="how">When you go quiet, ${n} reminds you ${btn('how', `<span data-k="${g.how}">${SAY[g.how] || SAY.once}</span>`, 'slot')}.</p>`
        : g.status === 'going' || g.status === 'done'
          ? `<div data-k="done" role="status">${head(o?.label || 'Answered', [g.yours && g.why, g.after?.[g.chose] || `${a.name} carries on with it.`].filter(Boolean).join(' '))}</div>${g.status === 'going' ? btn('undo', 'Undo', 'mclk') : ''}`
          : g.status === 'left'
            ? `<div data-k="left" role="status">${head('Fine, I will leave it', 'I will not ask again. Tell me when you want to pick it up.')}</div>${btn('undo', 'Undo', 'mclk')}`
            : `<p data-k="gone">${esc(g.text)}</p>`;
    return `<div class="row aga ${g.status}${fresh ? ' new' : ''}" data-morph="s" data-row="${esc(r.id)}">${g.status === 'gone' ? '' : `<div class="agap" data-k="gap"><i></i>${gap(at - g.asked)}<i></i></div>`}<div class="agb" data-k="b"><span class="agx" data-k="face">${face(a, 's32')}</span><div>${body}</div></div></div>`;
  }
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-again]');
    if (!b || b.disabled) return;
    const rowId = b.closest('[data-row]')?.dataset.row;
    const act = b.dataset.again;
    const r = rows.get(rowId);
    if (!r) return;
    const at = { agentId: r.b.agentId || cur, rowId };
    try {
      if (act === 'type') {
        const i = document.getElementById('input');
        return i.focus();
      }
      if (act === 'how')
        return void (await api('ask-again-how', {
          agentId: at.agentId,
          how: NEXT[r.b.message.again.how] || 'daily',
        }));
      await api('ask-again', {
        ...at,
        ...(act === 'undo' ? { undo: true } : act === 'leave' ? { leave: true } : { pick: act }),
      });
    } catch (er) {
      toast(er.message);
    }
  });
  return { rowHtml, SAY };
})();
