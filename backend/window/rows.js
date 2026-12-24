function renderRow(r) {
  const b = r.b;
  const a = byId(cur);
  if (b.kind === 'message' && b.role === 'user') {
    if (b.replyTo) return '';
    if (b.fromAgent) {
      const f = byId(b.fromAgent.id);
      return `<div class="row"><div class="who">${f ? face(f, 's24') : ''}From ${esc(b.fromAgent.name)}</div><div class="msg text">${md(b.content)}</div></div>`;
    }
    const said =
      b.content === INTERVIEW
        ? INTERVIEW_SUG
        : BrokMarkup.clean(
            BrokFilm.clean(BrokPages.clean(String(b.content || '').replace(/^\[voice\] /, ''))),
          );
    const q = splitQuote(said);
    const bubble = said
      ? `<div class="msg">${q ? `${q.quotes.map(t => `<div class="q">${esc(t)}</div>`).join('')}${esc(q.rest)}` : esc(said)}</div>`
      : '';
    return `<div class="row me">${b.sent ? sentHtml(b.sent) : bubble}${b.waiting && isLive(cur) ? `<div class="waitnote">${esc(a?.name || 'The Bot')} reads this when its current step ends</div>` : ''}</div>`;
  }
  if (b.kind === 'message')
    return `<div class="row">${a?.room && b.author ? `<div class="who">${esc(b.author.name)}</div>` : ''}${b.aside ? `<div class="who">Quick answer while ${esc(a?.name || 'it')} works</div>` : ''}<div class="msg text${b.isStreaming ? ' caret' : ''}">${b.isStreaming ? md(b.content) : BrokX.mark(md(b.content), b.content, r.id)}</div>${b.isStreaming ? '' : readActs(r.id, b.content, a?.room && b.author ? b.author.name : '')}</div>`;
  if (b.kind === 'send-message') {
    const m = b.message || {};
    if (m.type === 'mail-card') return BrokMail.rowHtml(r);
    if (m.type === 'x-card') return BrokX.rowHtml(r);
    if (m.type === 'film-card') return BrokFilm.rowHtml(r);
    if (m.type === 'auto-review-approval') {
      const ask = BrokRules.askHtml(r);
      if (ask) return ask;
    }
    if (m.type === 'auto-review-approval' && m.approval?.status && m.approval.status !== 'pending') {
      const ap = m.approval;
      const st =
        { approved: 'Allowed once', always: 'Always allowed', denied: 'Denied', expired: 'Expired' }[
          ap.status
        ] || ap.status;
      return `<div class="row"><div class="chipcard" title="${esc(ap.command || ap.summary || '')}"><span class="ic">${ICON.shield}</span><b>Auto-review</b><span class="d">${esc(st)} · ${esc(ap.cardDescription || ap.summary || '')}</span></div></div>`;
    }
    if (m.type === 'app-ask') return BrokApps.askHtml(r);
    if (m.type === 'login-ask') return BrokSignins.askHtml(r);
    if (m.type === 'gfile-change') return BrokGoogle.askHtml(r);
    if (m.type === 'trick') return BrokTricks.rowHtml(r);
    if (m.type === 'page-card') return BrokPages.cardHtml(r);
    if (m.type === 'ask-again') return BrokAskAgain.rowHtml(r);
    if (m.type === 'watch-ask') return BrokWatch.askHtml(r);
    if (m.type === 'watch-change') return BrokWatch.changeHtml(r);
    const c = card(r);
    if (c) return `<div class="row" data-row="${esc(r.id)}">${c}</div>`;
    const who = b.author
      ? `<div class="who">${byId(b.author.id) ? face(byId(b.author.id), 's24') : ''}${esc(b.author.name)}</div>`
      : '';
    if (m.type === 'text')
      return `<div class="row">${who}<div class="msg text">${BrokX.mark(md(m.content), m.content, r.id)}</div>${readActs(r.id, m.content, b.author?.name)}</div>`;
    if (m.type === 'attachment')
      return `<div class="row">${who}${attachment(m.url, m.name)}${m.alt && m.alt !== m.name ? `<div class="notice" style="text-align:left;padding-left:4px">${esc(m.alt)}</div>` : ''}${BrokX.offer(r.id, m.alt, m.name)}</div>`;
    return '';
  }
  if (b.kind === 'notice' && b.stall && isLive(cur) && r.id === lastStall())
    return `<div class="notice">${esc(b.text || '')}<div class="acts stallacts"><button class="btn" data-act="stall-ask">What's happening?</button><button class="btn" data-act="stop-step">Stop this step</button><button class="btn red" data-act="stop-job">Stop the job</button></div></div>`;
  if (b.kind === 'notice' && Trouble.is(b.text)) return troubleRow(r, a);
  if (b.kind === 'notice' || b.text) return `<div class="notice">${esc(b.text || '')}</div>`;
  return '';
}

const troubleSeen = new Set();
function troubleRow(r, a) {
  const lim = r.b.limit;
  const name = a?.name || 'The Bot';
  if (lim && (lim.later || lim.sentAt || lim.resetAt > Date.now()) && !a?.room) {
    const rest = order.slice(order.indexOf(r.id) + 1).map(k => rows.get(k)?.b);
    const open =
      !isLive(cur) &&
      !lim.sentAt &&
      !rest.some(
        b =>
          (b.kind === 'message' && b.role !== 'user') ||
          b.kind === 'send-message' ||
          b.kind === 'tool-call' ||
          b.limit,
      );
    return Trouble.limitHtml(lim, {
      id: r.id,
      name,
      face: a ? face(a, 's32') : '',
      open,
      when: when(lim.resetAt),
      at: r.b.timestampMs,
    });
  }
  const after = order.slice(order.indexOf(r.id) + 1);
  const latest =
    !isLive(cur) && after.every(k => rows.get(k)?.b.kind === 'notice' && !Trouble.is(rows.get(k).b.text));
  const fresh = Date.now() - (r.b.timestampMs || 0) < 4000 && !troubleSeen.has(r.id);
  if (fresh) setTimeout(() => troubleSeen.add(r.id), 1200);
  const canRetry =
    !a?.room &&
    order.slice(0, order.indexOf(r.id)).some(k => {
      const b = rows.get(k)?.b;
      return b?.kind === 'message' && b.role === 'user' && !b.fromAgent;
    });
  return Trouble.html(r.b.text, {
    name: a?.name || 'The Bot',
    face: a ? face(a, 's32') : '',
    latest,
    fresh,
    canRetry,
  });
}
async function troubleAct(t) {
  const what = t.dataset.trouble;
  if (what === 'more') return Trouble.more(t);
  if (what === 'copy') {
    await navigator.clipboard.writeText(t.dataset.raw);
    return toast('Details copied');
  }
  if (what === 'limit') {
    t.disabled = true;
    try {
      await api('limit-send', { agentId: cur, rowId: t.dataset.row, how: t.dataset.how });
    } catch (e) {
      t.disabled = false;
      toast(e.message);
    }
    return;
  }
  if (what === 'retry') {
    t.disabled = true;
    t.lastElementChild.textContent = 'Trying again…';
    const e = await api('retry', { agentId: cur }).then(
      x => x.error,
      x => x.message,
    );
    if (e) {
      t.disabled = false;
      t.lastElementChild.textContent = 'Try again';
      toast(e);
    }
    return;
  }
  const go = t.dataset.go;
  if (go === 'model') return $('modelBtn').offsetParent ? modelMenu($('modelBtn')) : openSettings('models');
  if (go === 'fresh') {
    if (
      confirm(
        'Start a new conversation? The Bot keeps its personality, habits, memories and skills, but this chat is cleared.',
      )
    ) {
      await api('fresh', { agentId: cur });
      openAgent(cur);
    }
    return;
  }
  return openSettings(go === 'accounts' ? 'keys' : 'models');
}
