(() => {
  const box = document.createElement('div');
  box.id = 'finder';
  document.body.append(box);
  const ARROW =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h13M13 6l6 6-6 6"/></svg>';
  const PLUS =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>';
  const SAID =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M5 5h14v11H10l-5 4z"/></svg>';
  const GLASS =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/></svg>';
  const PAGES = [
    ['Tasks', 'tasks'],
    ['Routines', 'routines', 'watching schedule'],
    ['Pages', 'pages', 'dashboard'],
    ['Inbox', 'inbox', 'feed brief'],
    ['Meeting notes', 'meeting', 'calls'],
    ['Library', 'library', 'files documents pictures tables videos'],
    ['Your day', 'day', 'time focus'],
    ['Brain', 'brain', 'map memory'],
  ];
  let q = '';
  let at = 0;
  let list = [];
  let hits = [];
  let hitsFor = '';
  let from = null;
  let wait = 0;
  let asked = 0;
  const flat = s =>
    String(s || '')
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .toLowerCase();
  const inChat = () => view === 'chat' && byId(cur);

  function things() {
    const main = byId(S.main);
    const here = byId(cur);
    const out = [];
    for (const a of S.agents.slice().sort((x, y) => (y.last || 0) - (x.last || 0)))
      out.push({
        g: 'Bots',
        name: a.name,
        also: a.purpose,
        bot: a,
        note: isLive(a.id) ? 'Working now' : a.hidden ? 'Hidden' : a.room ? 'Room' : '',
        run: () => openAgent(a.id),
      });
    const act = (name, run, note = '', also = '') => out.push({ g: 'Do', name, note, also, icon: PLUS, run });
    act('New Bot', () => openPage('hire'), '⌘ N', 'hire create');
    act('New room', newRoom, '', 'group create');
    act('Start a meeting', () => openPage('meeting'), '', 'record notes call');
    if (inChat()) {
      act('Find in this chat', openFind, '⌘ F', 'search');
      act('Add files', () => $('file').click(), '', 'attach upload');
      if (!here.room) {
        act(`Open the computer of ${here.name}`, () => openSide('computer'), '', 'browser screen');
        act(`About ${here.name}`, () => openSide('info'), '', 'details skills');
        act(`Change the look of ${here.name}`, () => editLook(here), '', 'face shape colour');
      }
      act(
        `New conversation with ${here.name}`,
        async () => {
          if (
            confirm(
              'Start a new conversation? The Bot keeps its personality, habits, memories and skills, but this chat is cleared.',
            )
          ) {
            await api('fresh', { agentId: here.id });
            openAgent(here.id);
          }
        },
        '',
        'clear fresh',
      );
      if (!here.room && here.id !== S.main)
        act(
          here.paused ? `Resume ${here.name}` : `Pause ${here.name}`,
          async () => {
            const r = await api('bot-pause', { id: here.id, paused: !here.paused });
            toast(r.text);
            refresh();
          },
          '',
          'stop',
        );
    }
    act('Let Brok get to know you', interview, '', 'interview questions');
    act('Getting started', () => BrokWelcome.open(), '', 'help set up tour');
    for (const [name, id, also] of PAGES)
      out.push({ g: 'Go to', name, also, icon: ARROW, run: () => openPage(id) });
    for (const [name, page, title] of BrokSettings.places())
      out.push({
        g: 'Settings',
        name,
        note: title === name ? '' : title,
        icon: ARROW,
        run: () => openSettings(page),
      });
    return { out, main };
  }
  function score(x, words) {
    const name = flat(x.name);
    const also = flat(`${x.also || ''} ${x.note || ''}`);
    let s = 0;
    for (const w of words) {
      if (name.startsWith(w)) s += 6;
      else if (new RegExp(`(^|[^\\p{L}\\p{N}])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'u').test(name))
        s += 4;
      else if (name.includes(w)) s += 2;
      else if (also.includes(w)) s += 1;
      else return 0;
    }
    return s + (x.g === 'Bots' ? 0.5 : 0);
  }
  const ORDER = ['Bots', 'Do', 'Go to', 'Settings', 'Said in a chat', 'Ask'];
  const MOST = { Bots: 6, Do: 5, 'Go to': 4, Settings: 5, 'Said in a chat': 8 };
  function work() {
    const words = flat(q).split(/\s+/).filter(Boolean);
    const { out, main } = things();
    if (!words.length) {
      const start = ['New Bot', 'Start a meeting', 'Tasks', 'Inbox', 'Weekly limit'];
      list = [
        ...out.filter(x => x.bot && x.bot.id !== (inChat() ? cur : '')).slice(0, 3),
        ...start.map(n => out.find(x => !x.bot && x.name === n)).filter(Boolean),
      ];
    } else {
      const ranked = out
        .map(x => ({ ...x, s: score(x, words) }))
        .filter(x => x.s)
        .sort((a, b) => b.s - a.s);
      const best = {};
      for (const x of ranked) (best[x.g] ||= []).push(x);
      if (hitsFor === q)
        best['Said in a chat'] = hits.map(h => ({
          g: 'Said in a chat',
          name: h.snippet.replace(/\s+/g, ' ').replace(/[*_`#]/g, ''),
          note: `${byId(h.agentId)?.name || 'Bot'}, ${new Date(Number(h.timestampMs)).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`,
          icon: SAID,
          run: () => jump(h),
        }));
      const groups = ORDER.filter(g => best[g]?.length).sort(
        (a, b) =>
          (a === 'Said in a chat') - (b === 'Said in a chat') ||
          (best[b][0].s || 0) - (best[a][0].s || 0) ||
          ORDER.indexOf(a) - ORDER.indexOf(b),
      );
      list = groups.flatMap(g => best[g].slice(0, MOST[g]));
      if (!list.length || q.trim().length > 12)
        list.push({
          g: 'Ask',
          name: `Ask ${main?.name || 'Brok'}: ${q.trim()}`,
          icon: SAID,
          plain: true,
          run: async () => {
            await openAgent(S.main);
            $('input').value = q.trim();
            grow();
            renderComposer();
            send();
          },
        });
    }
    at = Math.max(0, Math.min(at, list.length - 1));
  }
  function marked(x) {
    if (!q.trim() || x.plain) return esc(x.name);
    const name = x.name;
    const low = [...name].map(c => flat(c)[0] || ' ').join('');
    const chars = [...name];
    const hit = new Array(chars.length).fill(false);
    for (const w of flat(q).split(/\s+/).filter(Boolean)) {
      const i = low.indexOf(w);
      if (i >= 0) hit.fill(true, i, i + w.length);
    }
    let html = '';
    let on = false;
    chars.forEach((c, i) => {
      if (hit[i] !== on) {
        html += hit[i] ? '<mark>' : '</mark>';
        on = hit[i];
      }
      html += esc(c);
    });
    return html + (on ? '</mark>' : '');
  }
  function draw() {
    let last = '';
    const items = list
      .map((x, i) => {
        const head = x.g !== last && x.g !== 'Ask' ? `<div class="gp" role="presentation">${x.g}</div>` : '';
        last = x.g;
        return `${head}<div class="it${i === at ? ' on' : ''}" role="option" id="fd${i}" aria-selected="${i === at}" data-i="${i}">${x.bot ? face(x.bot) : `<span class="ii" aria-hidden="true">${x.icon}</span>`}<span class="g" title="${esc(x.name)}">${marked(x)}</span>${x.note ? `<small>${esc(x.note)}</small>` : ''}</div>`;
      })
      .join('');
    box.querySelector('.fl').innerHTML = items;
    const inp = box.querySelector('input');
    inp.setAttribute('aria-activedescendant', list.length ? 'fd' + at : '');
  }
  function move(to) {
    at = (to + list.length) % list.length;
    box.querySelectorAll('.it').forEach((e, i) => {
      e.classList.toggle('on', i === at);
      e.setAttribute('aria-selected', i === at);
      if (i === at) e.scrollIntoView({ block: 'nearest' });
    });
    if (!at) box.querySelector('.fl').scrollTop = 0;
    box.querySelector('input').setAttribute('aria-activedescendant', 'fd' + at);
  }
  function open() {
    if (box.classList.contains('show')) return close();
    closeMenu();
    if ($('modal').classList.contains('show')) closeModal();
    from = document.activeElement;
    q = '';
    at = 0;
    hits = [];
    hitsFor = '';
    box.innerHTML = `<section class="fdr" role="dialog" aria-modal="true" aria-label="Find anything"><label class="fdi">${GLASS}<input placeholder="Find a Bot, a setting or something said" aria-label="Find a Bot, a page, a setting or something said" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="true" aria-controls="fdl"></label><div class="fl" id="fdl" role="listbox" aria-label="Results"></div><div class="ft"><span><kbd>↑ ↓</kbd>Move</span><span><kbd>↵</kbd>Open</span><span><kbd>esc</kbd>Close</span></div></section>`;
    box.classList.add('show');
    work();
    draw();
    box.querySelector('input').focus();
  }
  function close(back = true) {
    box.classList.remove('show');
    clearTimeout(wait);
    asked++;
    if (back) from?.focus?.({ focusVisible: false });
    from = null;
  }
  async function go(x) {
    if (!x) return;
    close(false);
    try {
      await x.run();
    } catch (e) {
      toast(e.message || 'That did not work');
    }
  }
  async function jump(h) {
    await openAgent(h.agentId);
    for (let i = 0; i < 40 && !rows.has(h.entryId) && more && cur === h.agentId; i++) await older();
    if (cur !== h.agentId) return;
    const el = [...$('rows').children].find(e => e._k === 'r:' + h.entryId);
    if (!el) return toast('That message is no longer in the chat');
    el.scrollIntoView({ block: 'center' });
    el.classList.add('found');
    setTimeout(() => el.classList.remove('found'), 1900);
  }
  box.addEventListener('input', e => {
    q = e.target.value;
    at = 0;
    work();
    draw();
    clearTimeout(wait);
    const now = q;
    const n = ++asked;
    if (now.trim().length < 2) return;
    wait = setTimeout(async () => {
      const j = await api('search', { q: now.trim() }).catch(() => ({}));
      if (n !== asked) return;
      hits = (j.messageMatches || []).filter(h => byId(h.agentId));
      hitsFor = now;
      const keep = at;
      work();
      at = Math.min(keep, Math.max(0, list.length - 1));
      draw();
    }, 180);
  });
  box.addEventListener('keydown', e => {
    if (e.isComposing) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (list.length) move(at + (e.key === 'ArrowDown' ? 1 : -1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      go(list[at]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      close();
    } else if (e.key === 'Tab') e.preventDefault();
    else if (e.metaKey && e.key === 'k') {
      e.preventDefault();
      close();
    } else return;
    e.stopPropagation();
  });
  box.addEventListener('pointermove', e => {
    const t = e.target.closest('.it');
    if (t && +t.dataset.i !== at && (e.movementX || e.movementY)) {
      at = +t.dataset.i;
      box.querySelectorAll('.it').forEach((x, i) => {
        x.classList.toggle('on', i === at);
        x.setAttribute('aria-selected', i === at);
      });
    }
  });
  box.addEventListener('mousedown', e => {
    if (!e.target.closest('input')) e.preventDefault();
  });
  box.addEventListener('click', e => {
    e.stopPropagation();
    if (e.target === box) return close();
    const t = e.target.closest('.it');
    if (t) go(list[+t.dataset.i]);
  });
  window.Finder = { open, close, isOpen: () => box.classList.contains('show') };
})();
