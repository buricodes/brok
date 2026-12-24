function connect() {
  const es = new EventSource('/brok/app/events');
  es.addEventListener('rows', e => onRows(JSON.parse(e.data)));
  es.addEventListener('live', e => {
    const { agentId, running, handoff } = JSON.parse(e.data);
    S.live = S.live.filter(x => x !== agentId);
    if (running) S.live.push(agentId);
    if (handoff) S.handoffs[agentId] = handoff;
    else delete S.handoffs[agentId];
    renderList();
    if (agentId === cur) {
      renderTop();
      renderComposer();
      schedule();
    }
    if (agentId === TO.id) drawTakeover();
    BrokPages.live();
    BrokMarkup.live(agentId);
    BrokFresh.live(agentId);
  });
  es.addEventListener('roster', () => refresh());
  es.addEventListener('meeting', e => BrokMeet.news(JSON.parse(e.data)));
  es.addEventListener('state', e => {
    const { agentId, families } = JSON.parse(e.data);
    const box = families.find(f => f.startsWith('box:'));
    if (box) BrokFresh.step(agentId, box.slice(4));
    if (families.includes('rules')) BrokRules.news();
    if (families.includes('library') || families.includes('pages')) BrokLibrary.news();
    if (families.includes('apps')) BrokApps.news();
    if (families.includes('signins')) BrokSignins.news();
    if (families.includes('gfiles')) BrokGoogle.news();
    if (families.includes('watches')) BrokWatch.news();
    if (families.includes('pages')) BrokPages.news();
    if (families.includes('savings')) BrokSavings.news();
    if (families.some(f => /task|automation/i.test(f))) {
      BrokTasks.news();
      if (view === 'routines') openPage(view);
    }
  });
  es.addEventListener('ping', e => {
    const d = JSON.parse(e.data);
    if (S.needs !== d.needs) BrokTasks.news();
    S.needs = d.needs;
    S.unread = d.unread;
    renderList();
  });
  es.addEventListener('hello', () => {
    if (connect.seen) {
      refresh();
      if (view === 'chat' && cur) openAgent(cur);
    }
    connect.seen = true;
  });
}

let sending = false;
async function send() {
  if (sending) return;
  if (!dictating()) return sendNow();
  sending = true;
  const chat = cur;
  try {
    if ((await Dictate.stop()) && cur === chat && view === 'chat') return await sendNow();
  } finally {
    sending = false;
  }
}
async function sendNow() {
  const box = $('input');
  const text = box.value.trim();
  if (!text && !pending.length) {
    if (isLive(cur)) await api('interrupt', { agentId: cur }).catch(e => toast(e.message));
    return;
  }
  if (pending.some(uploading)) return toast('Your files are still being added. Send again in a moment.');
  const attachments = pending.filter(p => p.path).map(p => ({ path: p.path, name: p.name }));
  const spots = pending.filter(p => p.spot).map(p => spotName(p.spot));
  Dictate.sent(text);
  const sentPending = pending;
  const quotes = pending
    .filter(p => p.quote)
    .map(p => `> ${p.quote.who}: ${p.quote.text}`)
    .join('\n>\n');
  box.value = '';
  pending = [];
  delete drafts[cur];
  saveDraft();
  drawChips();
  grow();
  renderComposer();
  const said = spots.length ? `${text}${text ? '\n\n' : ''}(Pointing at ${spots.join('; ')})` : text;
  const full = quotes ? `${quotes}\n\n${said}` : said;
  try {
    await api('send', { agentId: cur, text: full, attachments });
    forget(sentPending);
    return true;
  } catch (e) {
    toast(e.message);
    box.value = text;
    pending = sentPending;
    drawChips();
    renderComposer();
  }
  return false;
}
const spotName = s =>
  `${s.label ? `${s.role ? s.role.toLowerCase() + ' ' : ''}“${s.label}”` : s.role ? s.role.toLowerCase() : 'this'} in ${s.app}`;
async function pointAt() {
  closeMenu();
  try {
    const s = await api('point', {});
    if (s.cancelled) return;
    pending.push({ spot: { app: s.app, role: s.role, label: s.label, icon: s.icon } });
    drawChips();
    renderComposer();
    $('input').focus();
  } catch (e) {
    toast(e.message);
  }
}
const grow = () => {
  const t = $('input');
  t.style.height = 'auto';
  t.style.height = Math.min(220, t.scrollHeight) + 'px';
};
