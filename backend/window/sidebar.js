function paintList(html) {
  const box = $('listIn');
  const rowsOf = () => [...box.querySelectorAll('[data-agent][data-k]')];
  const was = new Map(rowsOf().map(el => [el, el.offsetTop]));
  Kit.paint(box, html);
  for (const el of rowsOf()) {
    const moved = was.has(el) ? was.get(el) - el.offsetTop : 0;
    if (moved && !Kit.calm())
      el.animate([{ transform: `translateY(${moved}px)` }, { transform: 'none' }], {
        duration: 300,
        easing: GLIDE,
      });
  }
  const on = box.querySelector('.item.on');
  const pill = $('listPill');
  const first = !pill.classList.contains('show');
  pill.classList.toggle('show', !!on);
  if (!on) return;
  if (first) pill.style.transition = 'none';
  pill.style.transform = `translateY(${on.offsetTop}px)`;
  pill.style.height = on.offsetHeight + 'px';
  if (first) {
    pill.offsetWidth;
    pill.style.transition = '';
  }
}
let hidOpen = false;
function hiddenHtml(list) {
  if (!list.length) return '';
  return `<button type="button" class="hidn" data-k="hidn" data-act="hidden" aria-expanded="${hidOpen}"><span class="fcs">${list
    .slice(0, 4)
    .map(a => face(a, 's24', isLive(a.id) ? 'work' : unseen.has(a.id) ? 'new' : ''))
    .join(
      '',
    )}</span>${list.length} hidden</button><div class="hidl${hidOpen ? ' open' : ''}" data-k="hidl"><div${hidOpen ? '' : ' inert'}>${list.map(a => `<div class="hr1" data-k="${a.id}" data-agent="${a.id}"><button type="button" class="nm1" title="Open ${esc(a.name)}">${esc(a.name)}</button><button type="button" class="sh1" data-act="unhide" data-id="${a.id}" aria-label="Show ${esc(a.name)} again">Show again</button></div>`).join('')}</div></div>`;
}
async function hideBot(a, hidden) {
  const el = hidden && !Kit.calm() && document.querySelector(`#listIn > [data-agent="${CSS.escape(a.id)}"]`);
  if (el) {
    el.style.overflow = 'hidden';
    await el
      .animate(
        [
          { height: el.offsetHeight + 'px', opacity: 1, transform: 'none' },
          { height: 0, minHeight: 0, paddingBlock: 0, opacity: 0, transform: 'translateY(40px) scale(.9)' },
        ],
        { duration: 300, easing: 'cubic-bezier(.2,0,0,1)' },
      )
      .finished.catch(() => {});
    el.style.display = 'none';
  }
  try {
    await api('bot-hide', { id: a.id, hidden });
    a.hidden = hidden;
    if (!hidden && S.agents.filter(x => x.hidden).length === 0) hidOpen = false;
  } finally {
    if (el) {
      el.style.overflow = '';
      el.style.display = '';
    }
    renderList();
  }
  if (hidden) {
    toast(`${a.name} is hidden. It comes back when it needs you.`);
    if (cur === a.id && view === 'chat') openAgent(S.main);
  }
}
function renderList() {
  const item = a => {
    const dot = isLive(a.id) ? 'work' : S.handoffs[a.id] ? 'need' : unseen.has(a.id) ? 'new' : '';
    const sub = isLive(a.id) ? 'Working…' : drafts[a.id] ? 'Draft: ' + drafts[a.id].slice(0, 30) : '';
    return `<div class="item${a.id === cur && view === 'chat' ? ' on' : ''}" data-k="${a.id}" data-agent="${a.id}">${face(a, '', dot)}<div class="nm"><b>${esc(a.name)}</b>${sub ? `<small${isLive(a.id) ? ' class="busy"' : ''}>${esc(sub)}</small>` : ''}</div></div>`;
  };
  const nav = (k, icon, label, extra = '') =>
    `<div class="item nav${view === k ? ' on' : ''}" data-k="${k}" data-page="${k}"><span class="ic">${icon}</span><div class="nm">${label}</div>${extra}</div>`;
  const n = S.needs + S.unread;
  const bots = S.agents.slice().sort((x, y) => (y.last || 0) - (x.last || 0));
  paintList(
    nav('tasks', ICON.tasks, 'Tasks', BrokTasks.badge()) +
      nav('routines', ICON.clock, 'Routines') +
      nav('pages', ICON.pages, 'Pages') +
      nav('inbox', ICON.inbox, 'Inbox', n ? `<span class="count">${n}</span>` : '') +
      nav('meeting', ICON.meet, 'Meeting notes', BrokMeet.badge()) +
      nav('library', ICON.library, 'Library') +
      nav('day', ICON.day, 'Your day') +
      '<div class="gap" data-k="gap"></div>' +
      bots
        .filter(a => !a.hidden)
        .map(item)
        .join('') +
      hiddenHtml(bots.filter(a => a.hidden)),
  );
  $('meBtn').textContent = (S.name || 'Me').charAt(0).toUpperCase();
}
