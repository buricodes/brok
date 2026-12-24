function patchRows(parts, box = $('rows')) {
  const have = new Map();
  for (const el of [...box.children])
    if (el._k) have.set(el._k, el);
    else el.remove();
  let at = box.firstChild;
  for (const [k, html] of parts) {
    if (!html) continue;
    let el = have.get(k);
    if (!el || el._h !== html) {
      const t = document.createElement('template');
      t.innerHTML = html;
      const fresh =
        t.content.childElementCount === 1
          ? t.content.firstElementChild
          : Object.assign(document.createElement('div'), { innerHTML: html });
      fresh._k = k;
      fresh._h = html;
      if (el && fresh.dataset.morph && el.dataset.morph) {
        (({ w: BrokWatch, l: Rich, s: BrokMorph })[fresh.dataset.morph] || BrokApps).morph(el, fresh);
        el._h = html;
        have.delete(k);
        if (el === at) at = at.nextSibling;
        else box.insertBefore(el, at);
        continue;
      }
      if (el) {
        if (el === at) at = fresh;
        el.replaceWith(fresh);
        have.delete(k);
      }
      el = fresh;
    }
    have.delete(k);
    if (el === at) at = at.nextSibling;
    else box.insertBefore(el, at);
  }
  for (const el of have.values()) el.remove();
}

let raf = 0;
const schedule = () => {
  if (!raf)
    raf = requestAnimationFrame(() => {
      raf = 0;
      renderChat();
    });
};
function renderChat() {
  if (view !== 'chat' || loading) return;
  const chat = $('chat');
  const stick = chat.scrollHeight - chat.scrollTop - chat.clientHeight < 140;
  const a = byId(cur);
  if (!order.length) {
    const sugs =
      a?.id === S.main
        ? [
            INTERVIEW_SUG,
            'What can you do?',
            'Hire a Bot that finds AI news every morning',
            'Remind me to stretch at 4pm',
            'What did I miss today?',
          ]
        : a?.room
          ? ['Everyone, introduce yourselves', 'Plan my week together']
          : ['What are you working on?', 'What do you remember about me?', 'Show me your routines'];
    $('rows').innerHTML =
      `<div class="empty"><div>${face(a, 's64').replace('class="face s64"', 'class="face s64" style="margin:0 auto"')}<h2>${esc(a?.name || 'Brok')}</h2><div>${esc(a?.purpose || 'Ask anything, or give me a job.')}</div>
      <div class="sugs">${sugs.map(t => `<button data-sug="${esc(t)}">${esc(t)}</button>`).join('')}</div></div></div>`;
    return;
  }
  wantFollow(lastReplyId());
  const parts = [];
  let group = [];
  let files = [];
  let lastT = 0;
  const flush = live => {
    if (group.length) {
      parts.push(['t:' + group[0].id, toolHtml(group, !!live)]);
      group = [];
    }
  };
  const flushFiles = () => {
    if (files.length) {
      parts.push(['f:' + files[0].id, sentFiles(files)]);
      files = [];
    }
  };
  if (more)
    parts.push([
      'older',
      `<div class="notice"><button class="btn" data-act="older">Show earlier messages</button></div>`,
    ]);
  for (const k of order) {
    const r = rows.get(k);
    const t = r.b.timestampMs || 0;
    if (t && t - lastT > 45 * 60000 && r.b.kind !== 'tool-call') {
      flush();
      parts.push(['s:' + k, `<div class="stamp">${when(t)}</div>`]);
    }
    if (t) lastT = t;
    if (r.b.kind === 'user-attachment') {
      flush();
      files.push(r);
      continue;
    }
    flushFiles();
    if (r.b.kind === 'tool-call') {
      group.push(r);
      continue;
    }
    flush();
    parts.push(['r:' + k, renderRow(r)]);
    const b = r.b;
    const said =
      b.isStreaming || b.role === 'user'
        ? ''
        : b.kind === 'message'
          ? b.content
          : b.message?.type === 'text'
            ? b.message.content
            : '';
    const links = said && Rich.linkRow(k, said);
    if (links) parts.push(['l:' + k, links]);
  }
  flushFiles();
  const waits = order
    .map(k => rows.get(k).b.message)
    .filter(m => m?.type === 'auto-review-approval' && m.approval?.status === 'pending')
    .map(m => m.approval.requestId);
  if (waits.length > 1) {
    flush();
    parts.push([
      'allowall',
      `<div class="row"><div class="allask"><span>${waits.length} requests are waiting</span><button class="btn pri" data-act="approve" data-req="${esc(waits[0])}" data-also="${esc(waits.slice(1).join(' '))}" data-res="1">Allow all ${waits.length}</button><button class="btn red" data-act="approve" data-req="${esc(waits[0])}" data-also="${esc(waits.slice(1).join(' '))}" data-res="2">Deny all</button></div></div>`,
    ]);
  }
  flush(isLive(cur));
  if (
    isLive(cur) &&
    !rows.get(order[order.length - 1])?.b.isStreaming &&
    !group.length &&
    !order.some(k => rows.get(k)?.b.status === 'pending' && rows.get(k)?.b.kind === 'tool-call')
  )
    parts.push([
      'thinking',
      `<div class="row"><div class="chipcard" style="width:auto;min-height:40px"><span class="spin"></span><span class="d">Thinking</span></div></div>`,
    ]);
  const focusEl = document.activeElement;
  const focusForm = focusEl?.closest?.('form');
  const focusKey = focusForm && (focusForm.dataset.form || focusForm.dataset.secret);
  const focusName = focusEl?.name;
  const formVals = {};
  document.querySelectorAll('#rows form').forEach(f => {
    formVals[f.dataset.form || f.dataset.secret] = Object.fromEntries(
      [...f.elements].filter(e => e.name).map(e => [e.name, e.type === 'checkbox' ? e.checked : e.value]),
    );
  });
  const drafts = {};
  document
    .querySelectorAll('#rows [data-draft]')
    .forEach(t => (drafts[t.closest('[data-row]').dataset.row] = t.value));
  patchRows(parts);
  Rich.after();
  document.querySelectorAll('#rows form').forEach(f => {
    const v = formVals[f.dataset.form || f.dataset.secret];
    if (v)
      for (const e of f.elements)
        if (e.name in v) e.type === 'checkbox' ? (e.checked = v[e.name]) : (e.value = v[e.name]);
  });
  document.querySelectorAll('#rows [data-draft]').forEach(t => {
    const k = t.closest('[data-row]').dataset.row;
    if (k in drafts) t.value = drafts[k];
  });
  if (focusKey && focusName)
    document
      .querySelector(`#rows form[data-form="${focusKey}"], #rows form[data-secret="${focusKey}"]`)
      ?.elements[focusName]?.focus();
  if (stick) chat.scrollTop = chat.scrollHeight;
  if (find.open) findRun(false);
  if (!livePoll || liveFor !== cur) pollLive();
}

function renderTop() {
  const a = byId(cur);
  const tb = $('topbar');
  const tr = $('topright');
  tb.classList.toggle('slim', view !== 'chat');
  tb.classList.toggle('edge', ['inbox', 'day', 'brain'].includes(view));
  if (view !== 'chat' || !a) {
    tb.innerHTML = '';
    tr.innerHTML = '';
    return;
  }
  const live = isLive(cur);
  Kit.paint(
    tb,
    `<button class="ident" id="identBtn">${face(a)}<span>${esc(a.name)}</span>${live ? '<span class="working"><i></i>Working</span>' : ''}<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="m6 9 6 6 6-6"/></svg></button>` +
      (a.id === S.main
        ? `<button class="pill" data-page="brain">${ICON.brain.replace('<svg', '<svg width="15" height="15"')}Brain</button>`
        : ''),
  );
  const r = (k, icon, t) =>
    `<button class="round${sideMode === k ? ' on' : ''}" data-side="${k}" title="${t}">${icon}</button>`;
  Kit.paint(
    tr,
    (a.room ? '' : r('computer', ICON.screen, a.name + "'s computer")) +
      r('info', ICON.info, 'About ' + a.name),
  );
}

const dictating = () => !!window.Dictate?.active();
function renderComposer() {
  const a = byId(cur);
  const live = isLive(cur);
  const has = $('input').value.trim() || pending.length;
  const send = $('send');
  $('input').placeholder = 'Message ' + (a?.name || 'Brok');
  const stops = live && !has && !dictating();
  send.innerHTML = stops ? ICON.stop : ICON.up;
  send.title = stops ? 'Stop' : 'Send';
  send.disabled = !stops && !has;
  const mb = $('modelBtn');
  if (model?.brain && !a?.room) {
    mb.hidden = false;
    mb.innerHTML = `<span class="em">${esc(model.brain.name)}</span>${ICON.chev}`;
    mb.setAttribute('aria-label', `Model: ${model.brain.name}. Change it`);
  } else mb.hidden = true;
  BrokFilm.drawHow();
}
