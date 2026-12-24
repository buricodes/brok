const drafts = JSON.parse(localStorage.getItem('brokDrafts') || '{}');
const saveDraft = () => {
  if (!cur) return;
  const v = $('input').value;
  if (v.trim()) drafts[cur] = v;
  else delete drafts[cur];
  localStorage.setItem('brokDrafts', JSON.stringify(drafts));
};

function showChat() {
  $('page').className = '';
  $('page').innerHTML = '';
  $('chatWrap').style.display = 'flex';
}
function showPage(cls = '') {
  if (dictating()) Dictate.leave();
  saveDraft();
  closeSide();
  $('chatWrap').style.display = 'none';
  $('page').className = 'show ' + cls;
  renderList();
  renderTop();
}

let loading = null;
async function openAgent(id) {
  stopReading();
  if (!byId(id)) id = S.main;
  if (dictating()) Dictate.leave();
  const moved = view !== 'chat' || cur !== id;
  if (view !== 'chat') $('rows').innerHTML = '';
  saveDraft();
  view = 'chat';
  cur = id;
  loading = id;
  unseen.delete(id);
  rows = new Map();
  order = [];
  openTools = new Set();
  picked = {};
  model = null;
  showChat();
  localStorage.setItem('brokCur', id);
  $('input').value = drafts[id] || '';
  grow();
  renderList();
  renderTop();
  renderComposer();
  if (moved) enter($('topbar').querySelector('.ident'), 0);
  const slow = setTimeout(() => {
    if (cur === id) $('rows').innerHTML = '';
  }, 150);
  const [j, m] = await Promise.all([
    get(`/brok/app/rows?agent=${encodeURIComponent(id)}&limit=150`),
    byId(id)?.room ? null : api('model', { agentId: id }).catch(() => null),
  ]).finally(() => {
    clearTimeout(slow);
    if (loading === id) loading = null;
  });
  if (cur !== id) return;
  model = m;
  more = j.more;
  for (const r of j.rows) {
    rows.set(r.id, r);
    order.push(r.id);
  }
  Rich.fresh();
  renderChat();
  renderComposer();
  $('chat').scrollTop = $('chat').scrollHeight;
  if (moved) enter($('rows'));
  if (sideMode === 'computer' || sideMode === 'page') closeSide();
  else if (sideMode) openSide(sideMode);
  $('input').focus();
}

async function older() {
  const first = rows.get(order[0]);
  if (!first) return;
  const j = await get(`/brok/app/rows?agent=${encodeURIComponent(cur)}&before=${first.seq}&limit=150`);
  const chat = $('chat');
  const h = chat.scrollHeight;
  more = j.more;
  for (const r of j.rows.reverse())
    if (!rows.has(r.id)) {
      rows.set(r.id, r);
      order.unshift(r.id);
    }
  Rich.fresh();
  renderChat();
  chat.scrollTop = chat.scrollHeight - h;
}

function onRows({ agentId, rows: list }) {
  BrokMarkup.news(agentId, list);
  const a = byId(agentId);
  if (a) a.last = Date.now();
  if (agentId !== cur || view !== 'chat') {
    if (
      list.some(
        r =>
          (r.b.kind === 'message' && r.b.role === 'assistant' && !r.b.isStreaming) ||
          r.b.kind === 'send-message',
      )
    )
      unseen.add(agentId);
    renderList();
    return;
  }
  for (const r of list) {
    if (!rows.has(r.id)) order.push(r.id);
    rows.set(r.id, r);
  }
  schedule();
}
async function refresh() {
  Object.assign(S, await get('/brok/app/state'));
  renderList();
  renderTop();
  renderComposer();
}

async function openPage(k, opts = {}) {
  const p = $('page');
  const moved = view !== k || !p.classList.contains('show');
  view = k;
  if (moved) p.innerHTML = '';
  if (k === 'day') {
    showPage('frame-page');
    view = 'day';
    p.innerHTML = `<iframe src="/brok/day-page${opts.view ? '?view=' + encodeURIComponent(opts.view) : ''}"></iframe>`;
    return enterFrame();
  }
  if (k === 'brain' || k === 'inbox') {
    showPage('frame-page');
    p.innerHTML = `<iframe src="${k === 'brain' ? '/brok/brain-page' : '/brok/inbox-page' + (opts.item ? '?open=' + encodeURIComponent(opts.item) : '')}"></iframe>`;
    if (k === 'brain') view = 'brain';
    return enterFrame();
  }
  if (k === 'settings') return openSettings(opts.path || opts.view);
  if (k === 'tasks') return BrokTasks.open(opts);
  if (k === 'hire') return BrokHire.open();
  if (k === 'ready') return BrokShare.ready();
  if (k === 'share') return BrokShare.share(opts.id);
  if (k === 'pages') return BrokPages.open(opts);
  if (k === 'library') {
    await BrokLibrary.open();
    return;
  }
  if (k === 'meeting') {
    BrokMeet.open(opts);
    return moved && enter(p);
  }
  showPage();
  if (k === 'routines') await BrokWatch.open(opts);
  if (view !== k) return;
  if (moved) enter(p);
}
