window.BrokMail = (() => {
  const { esc } = Kit;
  const saves = {};
  const clocks = new Map();
  const cc = new Set();
  const seen = new Set();
  const X =
    '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  const size = n =>
    n < 1048576 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1048576).toFixed(1)} MB`;
  const bare = s =>
    String(s || '')
      .replace(/[^<>,]*<([^>]+)>/g, '$1')
      .trim();
  const btn = (act, words, cls = '', more = '') =>
    `<button type="button" class="${cls || 'btn'}" data-mail="${act}"${more}>${words}</button>`;
  const line = (id, k, label, value, extra = '', cls = '') =>
    `<div class="mcl" data-k="${k}"><label for="${k}-${id}">${label}</label><input id="${k}-${id}" class="${cls}" data-mf="${k}" value="${esc(value)}" autocomplete="off" spellcheck="${k === 'subject'}">${extra}</div>`;
  const thumb = f =>
    `<span class="mcf" data-k="${esc(f.path)}">${/\.(png|jpe?g|webp|gif|heic|pdf|csv|docx?|xlsx?|pptx?|mp4|mov|md|txt)$/i.test(f.name) ? `<img src="/brok/app/look?path=${encodeURIComponent(f.path)}" alt="" width="52" height="40">` : ''}<span class="nm" title="${esc(f.name)}">${esc(f.name)}</span><small>${size(f.size)}</small>${btn('unfile', X, 'mcx', ` data-v="${esc(f.path)}" aria-label="Remove ${esc(f.name)}"`)}</span>`;

  function editing(m, name) {
    return `<div data-k="edit" class="mce">${m.fault ? `<p class="mcbad" role="alert">${esc(m.fault)}</p>` : ''}<p class="mch">Here is the ${m.ref ? 'reply' : 'email'}. Change anything you like, then send it.</p>
      <div data-k="f${m.rev}">${line(m.id, 'to', 'To', m.to, m.cc || cc.has(m.id) ? '' : btn('cc', 'Cc', 'mcc', ' aria-label="Add people in copy"'))}${m.cc || cc.has(m.id) ? line(m.id, 'cc', 'Cc', m.cc) : ''}${line(m.id, 'subject', 'Subject', m.subject, '', 'subj')}
      <label class="sr-only" for="body-${m.id}">Message</label><textarea id="body-${m.id}" data-mf="body">${esc(m.body)}</textarea></div>
      <div class="mca">${m.files.map(thumb).join('')}${btn('file', 'Add a file', 'mclk')}</div>
      <div class="acts">${btn('send', 'Send', 'btn pri')}${btn('keep', 'Keep in Drafts')}${btn('ask', `Ask ${esc(name)} to change it`, 'mclk')}</div>
      <p class="mcs">Goes out from ${esc(m.from)}. Nothing is sent until you press Send.</p></div>`;
  }
  function waiting(m) {
    if (!clocks.has(m.sendAt))
      clocks.set(m.sendAt, Math.max(0, m.waitMs - Math.max(0, m.sendAt - Date.now())));
    const paper = `<span class="mcp" aria-hidden="true"><div><b>${esc(m.subject)}</b>${m.body
      .split(/\n{2,}/)
      .slice(0, 4)
      .map(p => `<p>${esc(p.slice(0, 220))}</p>`)
      .join('')}</div></span>`;
    return `<div data-k="wait" class="mcw">${paper}<div class="g"><h4 role="status">Sending to ${esc(bare(m.to))}</h4><p>You have ten seconds to change your mind.</p><div class="mcu"><i style="animation-duration:${m.waitMs}ms;animation-delay:-${clocks.get(m.sendAt)}ms"></i></div></div>${btn('undo', 'Undo')}</div>`;
  }
  function over(m) {
    const time = m.sentAt
      ? new Date(m.sentAt).toLocaleString('en-GB', {
          ...(new Date(m.sentAt).toDateString() === new Date().toDateString()
            ? {}
            : { day: 'numeric', month: 'short' }),
          hour: '2-digit',
          minute: '2-digit',
        })
      : '';
    const [t, p] = {
      sending: ['Sending', `To ${bare(m.to)}`],
      keeping: ['Keeping it in your Drafts', m.subject],
      sent: [
        'Sent',
        `To ${bare(m.to)}${time ? `, ${time}` : ''}. ${m.refused?.length ? `These addresses were refused: ${m.refused.join(', ')}.` : ''}`,
      ],
      kept: [
        m.where === 'mail' ? 'Open in Mail' : 'Kept in your Drafts',
        m.where === 'mail'
          ? 'It goes out when you press Send there.'
          : 'You can send it later from any mail app.',
      ],
      unsure: ['Not sure it went out', m.fault],
    }[m.status];
    return `<div data-k="${m.status}" class="mco"><h4 role="status">${m.status === 'sent' || m.status === 'kept' ? Kit.ICONS.tick(15) : ''}${esc(t)}</h4><p>${esc(p)}</p>${m.subject && m.status !== 'keeping' ? `<p class="mct" title="${esc(m.subject)}">${esc(m.subject)}</p>` : ''}${m.status === 'unsure' ? `<div class="acts">${btn('undo', 'Open it again')}</div>` : ''}</div>`;
  }
  function rowHtml(r) {
    const m = r.b.message.mail;
    const a = byId(cur);
    const fresh = Date.now() - (r.b.timestampMs || 0) < 5000 && !seen.has(r.id);
    if (fresh) setTimeout(() => seen.add(r.id), 900);
    return `<div class="row mcard${fresh ? ' new' : ''}" data-morph="s" data-row="${esc(r.id)}">${face(a, 's32')}<div class="mcb">${m.status === 'edit' ? editing(m, a?.name || 'the Bot') : m.status === 'wait' ? waiting(m) : over(m)}</div></div>`;
  }

  const of = el => {
    const id = el.closest('.mcard')?.dataset.row;
    const r = rows.get(id);
    return r && { id, m: r.b.message.mail };
  };
  const fields = m => ({ to: m.to, cc: m.cc, subject: m.subject, body: m.body });
  document.addEventListener('input', e => {
    const k = e.target.dataset?.mf;
    const c = k && of(e.target);
    if (!c) return;
    c.m[k] = e.target.value;
    const agentId = cur;
    clearTimeout(saves[c.id]);
    saves[c.id] = setTimeout(
      () => api('mail-edit', { agentId, id: c.id, ...fields(c.m) }).catch(() => {}),
      500,
    );
  });
  const run = async (op, c, more = {}) => {
    clearTimeout(saves[c.id]);
    await api(op, { agentId: cur, id: c.id, ...fields(c.m), ...more });
  };
  function addFile(c) {
    const pick = Object.assign(document.createElement('input'), { type: 'file', multiple: true });
    const agentId = cur;
    pick.onchange = async () => {
      for (const f of pick.files)
        try {
          const b = await api('upload-begin', { agentId, name: f.name, size: f.size });
          if (!(await fetch(b.url, { method: 'PUT', body: f })).ok)
            throw new Error(`Could not add ${f.name}. Try it again.`);
          const done = await api('upload-done', { token: b.token });
          await api('mail-file', {
            agentId,
            id: c.id,
            path: done.path,
            name: f.name,
            ...fields(rows.get(c.id)?.b.message.mail || c.m),
          });
        } catch (e) {
          toast(e.message);
        }
    };
    pick.click();
  }
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-mail]');
    const c = b && of(b);
    if (!c) return;
    const act = b.dataset.mail;
    try {
      if (act === 'cc') {
        cc.add(c.id);
        renderChat();
        return document.getElementById(`cc-${c.id}`)?.focus();
      }
      if (act === 'file') return addFile(c);
      if (act === 'unfile') return await run('mail-unfile', c, { path: b.dataset.v });
      if (act === 'ask') {
        await run('mail-ask', c);
        addQuote('The email', c.m.body || c.m.subject, 400);
        return $('input').focus();
      }
      b.disabled = true;
      try {
        await run({ send: 'mail-send', keep: 'mail-keep', undo: 'mail-undo' }[act], c);
      } finally {
        b.disabled = false;
      }
    } catch (er) {
      toast(er.message);
      if (act === 'send' && /address|who it goes/.test(er.message))
        document.getElementById(`to-${c.id}`)?.focus();
    }
  });
  return { rowHtml };
})();
window.BrokMorph = {
  morph(el, fresh) {
    for (const { name, value } of fresh.attributes)
      if (el.getAttribute(name) !== value) el.setAttribute(name, value);
    Kit.paint(el, fresh.innerHTML);
  },
};
