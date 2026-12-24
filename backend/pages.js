(() => {
  const { esc, paint } = Kit;
  const ic = (d, s = 16) =>
    `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const I = {
    back: '<path d="m15 5-7 7 7 7"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    more: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3"/>',
    say: '<path d="M20 11.5a7.5 7.5 0 0 1-11 6.6L4 19.5l1.4-4.6A7.5 7.5 0 1 1 20 11.5z"/>',
    wide: '<path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/>',
    chat: '<path d="M4 5h16v14H4zM13 5v14"/>',
    turn: '<path d="M20 11a8 8 0 1 0-2 6M20 5v6h-6"/>',
    name: '<path d="m4 20 1-4L16 5l3 3L8 19z"/>',
    past: '<path d="M4 12a8 8 0 1 0 2.5-5.8L4 8.500M4 4v4.500h4.500M12 8v4.500l3 1.500"/>',
    save: '<path d="M12 4v11M7.500 11l4.500 4.500L16.500 11M5 20h14"/>',
    bin: '<path d="M5 7h14M10 7V4.500h4V7M7 7l1 12.500h8L17 7"/>',
  };
  const bot = id => byId(id) || { id, name: 'Bot', color: '', shape: '' };
  const face = (id, s) => Kit.face(bot(id), S.main, s);
  const ago = t => {
    const m = Math.round((Date.now() - t) / 60000);
    return m < 1
      ? 'just now'
      : m < 60
        ? `${m} min ago`
        : m < 1440
          ? `${Math.round(m / 60)} h ago`
          : new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  };
  const when = t =>
    new Date(t).toLocaleString('en-GB', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  const act = (k, html, cls = '', v = '', more = '') =>
    `<button type="button" class="${cls}" data-g="${k}" data-v="${esc(v)}"${more}>${html}</button>`;
  let list = null;
  let V = null;
  let clock = 0;

  const picture = (p, cls) =>
    p.first
      ? `<span class="${cls} deck">${BrokDecks.thumb(p)}</span>`
      : `<span class="${cls}">${p.look ? `<img src="/brok/app/page-look?id=${esc(p.id)}&v=${p.look}" alt="" loading="lazy">` : face(p.agentId, 40)}</span>`;
  const alive = () => V && V.root.isConnected;
  const page = id => list?.find(p => p.id === id);

  async function load() {
    list = (await api('pages')).list;
  }
  function shell() {
    return `<header class="pgh" data-k="h"></header><div class="pgs"><div class="pgline" aria-hidden="true"></div></div><div class="pgfoot" data-k="f"></div>`;
  }
  function head() {
    const p = page(V.id);
    if (!p) return '';
    const busy = isLive(p.agentId) && V.sent;
    const bad = Object.entries(V.data || {}).filter(([, d]) => d.error);
    const at = Math.min(...Object.values(V.data || {}).map(d => d.at || Infinity));
    const sub = busy
      ? `${bot(p.agentId).name} is changing it`
      : bad.length
        ? `${bad.map(b => b[0]).join(', ')} could not be read${bad[0][1].at ? `, last read ${ago(bad[0][1].at)}` : ''}`
        : p.sources.length && at < Infinity
          ? `Live, read ${ago(at)}`
          : `Changed ${ago(p.at)}`;
    return `${V.full ? act('back', ic(I.back, 18), 'round pgb', '', ' aria-label="Back to Pages" title="Back to Pages"') : ''}${face(p.agentId, 28)}<div class="pgt">${V.naming ? `<input class="pgname" aria-label="Name of the page" maxlength="80" value="${esc(p.title)}">` : `<b title="${esc(p.title)}">${esc(p.title)}</b>`}<small class="${bad.length && !busy ? 'bad' : ''}" ${bad.length ? `title="${esc(bad.map(b => `${b[0]}: ${b[1].error}`).join('\n'))}"` : ''}>${esc(sub)}</small></div>
      ${act('comment', `${ic(I.say)}<span>${V.mode ? 'Done' : 'Comment'}</span>`, `btn pgcm${V.mode ? ' on' : ''}`, '', ` aria-pressed="${!!V.mode}"`)}${V.full ? act('pdf', `${ic(I.save)}<span>${V.pdf ? 'Saving' : 'Save'}</span>`, 'btn pgcm', '', ` title="Save as a PDF"${V.pdf ? ' disabled' : ''}`) : ''}${act('more', ic(I.more), 'round pgb', '', ' aria-label="More" title="More"')}${V.full ? '' : act('close', ic(I.close), 'round pgb', '', ' aria-label="Close the page" title="Close"')}`;
  }
  function foot() {
    const p = page(V.id);
    const n = V.notes.length;
    const a = V.ask;
    if (!p) return '';
    if (a)
      return `<div class="pgask" role="alertdialog" aria-label="${esc(a.title)}"><div><b>${esc(a.title)}</b>${a.text ? `<p>${esc(a.text)}</p>` : ''}</div>${act('yes', a.yes, 'btn pri')}${act('nope', a.no || 'Not now', 'btn')}</div>`;
    if (V.pick) return '';
    if (n)
      return `<div class="pgtray"><ol>${V.notes.map((c, i) => `<li data-k="c${c.key}"><i>${i + 1}</i><span><em>${esc(c.text || 'This part')}</em>${esc(c.note)}</span>${act('unnote', ic(I.close, 13), 'pgx', c.key, ` aria-label="Remove comment ${i + 1}"`)}</li>`).join('')}</ol><div>${act('send', V.sending ? 'Sending' : `Send ${n === 1 ? 'comment' : `${n} comments`} to ${esc(bot(p.agentId).name)}`, 'btn pri', '', V.sending ? ' disabled' : '')}<small>${V.mode ? 'Click another part to add more.' : ''}</small></div></div>`;
    return V.mode ? '<p class="pghint">Click the part you want changed.</p>' : '';
  }
  function draw() {
    if (!alive()) return;
    paint(V.root.querySelector('.pgh'), head());
    paint(V.root.querySelector('.pgfoot'), foot());
    const p = page(V.id);
    V.root.classList.toggle('busy', !!(p && isLive(p.agentId) && V.sent));
    V.root.classList.toggle('picking', !!V.mode);
  }
  const post = m => V?.port?.postMessage(m);

  function frame(p) {
    const me = V;
    const f = document.createElement('iframe');
    const old = me.frame;
    const ch = new MessageChannel();
    f.title = p.title;
    f.setAttribute('sandbox', 'allow-scripts allow-forms');
    f.referrerPolicy = 'no-referrer';
    f.src = `/brok/app/page-frame?id=${encodeURIComponent(p.id)}&v=${p.v}`;
    f.className = 'wait';
    let shown = false;
    let loads = 0;
    const show = () => {
      if (shown || V !== me) return;
      shown = true;
      if (me.top) ch.port1.postMessage({ type: 'top', y: me.top });
      f.className = '';
      if (old) {
        old.classList.add('gone');
        setTimeout(() => old.remove(), 260);
      }
    };
    ch.port1.onmessage = ({ data: m }) => {
      if (V === me && me.frame === f) hear(m, show);
    };
    f.addEventListener('load', () => {
      if (++loads > 1) {
        if (me.frame === f) frame(page(p.id) || p);
        return f.remove();
      }
      f.contentWindow.postMessage({ brok: p.id }, '*', [ch.port2]);
      setTimeout(show, 700);
    });
    me.frame = f;
    me.port = ch.port1;
    me.v = p.v;
    me.root.querySelector('.pgs').append(f);
    if (me.mode) ch.port1.postMessage({ type: 'mode', on: true });
  }
  const confirmed = (title, text, yes, go, no) => {
    V.pick = null;
    popGone();
    V.ask = { title, text, yes, go, no };
    draw();
    if (document.activeElement !== V.frame)
      V.root.querySelector('[data-g=nope]')?.focus({ preventScroll: true });
  };
  let lastError = '';
  function hear(m, show) {
    const p = page(V.id);
    if (!m || !p) return;
    if (m.type === 'ready') show();
    if (m.type === 'scroll') {
      V.top = Number(m.y) || 0;
      if (V.pick) {
        V.pick = null;
        popGone();
        draw();
      }
    }
    if (m.type === 'refresh') fresh(true);
    if (m.type === 'save') {
      const k = String(m.key).slice(0, 120);
      clearTimeout(V.saves[k]);
      V.saves[k] = setTimeout(
        () => api('page-save', { id: p.id, key: k, value: m.value }).catch(e => toast(e.message)),
        250,
      );
    }
    if (m.type === 'error' && m.text !== lastError) {
      lastError = m.text;
      api('page-error', { id: p.id, text: String(m.text) }).catch(() => {});
    }
    if (m.type === 'esc') {
      if (V.mode) mode(false);
    }
    if (m.type === 'pick' && V.mode) picked1(m);
    if (m.type === 'ask' && !V.ask) {
      const t = String(m.text || '').trim();
      if (t)
        confirmed(
          `Ask ${bot(p.agentId).name} to do this?`,
          t,
          `Ask ${esc(bot(p.agentId).name)}`,
          async () => {
            await api('send', { agentId: p.agentId, text: `${t}\n\n(Page ${p.id}: from a button on it)` });
            toast(`${bot(p.agentId).name} is on it`);
          },
        );
    }
    if (m.type === 'link' && !V.ask) {
      const url = String(m.url || '');
      api('page-link', { id: p.id, url })
        .then(r => {
          const go = () => window.open(url, '_blank', 'noopener');
          if (r.known) go();
          else confirmed(`Open ${r.host}?`, url.slice(0, 300), 'Open it', go);
        })
        .catch(e => toast(e.message));
    }
  }
  function mode(on) {
    V.mode = on;
    V.pick = null;
    popGone();
    post({ type: 'mode', on });
    draw();
  }
  function popGone() {
    V.root.querySelector('.pgpop')?.remove();
  }
  function picked1(m) {
    popGone();
    V.pick = {
      path: String(m.path).slice(0, 300),
      text: String(m.text || '').slice(0, 90),
      tag: String(m.tag).slice(0, 20),
    };
    const st = V.root.querySelector('.pgs');
    const b = m.box;
    const w = Math.min(320, st.clientWidth - 24);
    const f = document.createElement('form');
    f.className = 'pgpop';
    f.style.width = w + 'px';
    f.innerHTML = `<textarea rows="2" maxlength="600" aria-label="What should change here?" placeholder="What should change here?"></textarea><div>${act('drop', 'Cancel', 'btn')}<button class="btn pri">Add</button></div>`;
    st.append(f);
    const h = f.offsetHeight;
    const below = b.y + b.h + 12 + h < st.clientHeight;
    const y = below ? b.y + b.h + 12 : Math.max(12, Math.min(st.clientHeight - h - 12, b.y - h - 12));
    const x = Math.max(12, Math.min(st.clientWidth - w - 12, b.x));
    f.style.left = x + 'px';
    f.style.top = y + 'px';
    f.style.transformOrigin = `${Math.min(w, Math.max(0, b.x + 20 - x))}px ${below ? 0 : 100}%`;
    draw();
    f.querySelector('textarea').focus({ preventScroll: true });
  }
  function note(t) {
    if (!t.trim()) return V.root.querySelector('.pgpop textarea').focus();
    V.notes.push({ ...V.pick, note: t.trim(), key: ++V.n });
    V.pick = null;
    popGone();
    post({ type: 'pin', no: V.notes.length });
    draw();
  }
  async function sendNotes() {
    const p = page(V.id);
    const me = V;
    if (V.sending) return;
    V.sending = true;
    draw();
    const text = `On the page “${p.title}”:\n${V.notes.map((c, i) => `${i + 1}. ${c.text ? `“${c.text}”: ` : ''}${c.note}`).join('\n')}\n\n(Page ${p.id}: ${V.notes.map((c, i) => `${i + 1} is ${c.path}`).join('; ')})`;
    try {
      await api('send', { agentId: p.agentId, text });
      me.notes = [];
      me.sent = true;
      if (V === me) {
        post({ type: 'pins', keep: [] });
        me.sending = false;
        mode(false);
        toast(`${bot(p.agentId).name} has your ${text.includes('\n2. ') ? 'comments' : 'comment'}`);
      }
    } catch (e) {
      me.sending = false;
      draw();
      toast(e.message);
    }
  }
  async function fresh(force) {
    const me = V;
    const p = me && page(me.id);
    if (!p?.sources.length || me.reading) return;
    me.reading = true;
    try {
      const { data } = await api('page-data', { id: p.id, force });
      if (V === me) {
        me.data = data;
        post({ type: 'data', data });
      }
    } catch (e) {
      if (force) toast(e.message);
    } finally {
      me.reading = false;
      if (V === me) {
        me.readAt = Date.now();
        draw();
      }
    }
  }
  function mount(root, id, full) {
    V = { root, id, full, notes: [], saves: {}, n: 0, data: null, top: 0 };
    lastError = '';
    root.innerHTML = shell();
    root.classList.add('pgv');
    const p = page(id);
    draw();
    frame(p);
    fresh(false);
    clearInterval(clock);
    clock = setInterval(() => {
      if (!alive()) return clearInterval(clock);
      draw();
      if (
        document.visibilityState === 'visible' &&
        V.readAt &&
        Date.now() - V.readAt > (page(V.id)?.every || 5) * 60000
      )
        fresh(true);
    }, 20000);
  }
  async function full(id) {
    await load().catch(e => toast(e.message));
    if (!page(id)) {
      toast('That page is not there any more');
      return open({});
    }
    if (page(id).deck) {
      V = null;
      return BrokDecks.open(page(id));
    }
    showPage('frame-page pgfull');
    view = 'pages';
    renderTop();
    const el = document.createElement('section');
    $('page').replaceChildren(el);
    mount(el, id, true);
    enter(el, 0);
  }
  async function beside(id) {
    await load().catch(e => toast(e.message));
    const p = page(id);
    if (!p) return toast('That page is not there any more');
    if (p.deck) return full(id);
    if (view !== 'chat' || (cur !== p.agentId && !byId(cur)?.members?.includes(p.agentId)))
      await openAgent(p.agentId);
    clearTimeout(closeSide.t);
    sideMode = 'page';
    const body = $('sideBody');
    const el = document.createElement('section');
    body.dataset.for = 'page:' + id;
    body.replaceChildren(el);
    $('side').className = 'open wide pg';
    renderTop();
    mount(el, id, false);
  }

  const TRY = [
    ['My week', 'Make me a page that shows my week: what is planned, what is still open and what is done.'],
    [
      'What my Bots do',
      'Make me a page that shows what every Bot is working on, their routines and what they spent this month.',
    ],
    ['A plan', 'Make me a page with a plan I can tick off. Ask me first what it is for.'],
    [
      'A comparison',
      'Make me a page that compares a few options side by side. Ask me first what I am choosing between.',
    ],
  ];
  const say = async text => {
    await openAgent(S.main);
    const i = $('input');
    i.value = text;
    grow();
    i.focus();
    i.setSelectionRange(text.length, text.length);
  };
  const listHtml =
    () => `<div class="ph">Pages</div><div class="psub">Things your Bots make for you: dashboards, plans, slides, small tools.</div>
    <form class="pgnew"><input id="pgask" aria-label="What page do you want?" placeholder="Say what you want to see" autocomplete="off"><button class="btn pri">Ask Brok</button></form><div class="pgtry">${TRY.map(([t], i) => act('try', t, '', i)).join('')}</div>
    ${list?.length ? `<div class="pggrid">${list.map((p, i) => `<button type="button" class="pgi" data-g="open" data-v="${esc(p.id)}" data-k="${esc(p.id)}" style="--i:${Math.min(i, 8)}">${picture(p, 'pgp')}<span class="pgm">${face(p.agentId, 26)}<span><b>${esc(p.title)}</b><small>${esc(bot(p.agentId).name)}, ${ago(p.at)}</small></span></span></button>`).join('')}</div>` : list ? `<div class="pgnone">${face(S.main, 56)}<b>No pages yet</b><p>Ask for something you want to look at more than once. It stays here and keeps itself up to date.</p></div>` : ''}`;
  async function open(opts = {}) {
    if (opts.item) return full(opts.item);
    showPage();
    view = 'pages';
    renderList();
    renderTop();
    await load().catch(e => toast(e.message));
    if (view !== 'pages') return;
    const p = $('page');
    V = null;
    p.innerHTML = '<div class="pgl"></div>';
    p.firstChild.innerHTML = listHtml();
    p.scrollTop = 0;
    enter(p);
  }
  let due = 0;
  const news = () => {
    BrokDecks.news();
    clearTimeout(due);
    due = setTimeout(async () => {
      const box = $('page').querySelector('.pgl');
      if (!alive() && !box) return;
      await load().catch(() => {});
      if (alive()) {
        const p = page(V.id);
        if (!p) {
          const wasFull = V.full;
          V = null;
          return wasFull ? open({}) : closeSide();
        }
        if (p.v !== V.v) {
          V.sent = false;
          V.notes = [];
          V.pick = null;
          popGone();
          frame(p);
          fresh(false);
        }
        draw();
      } else if (box?.isConnected) paint(box, listHtml());
    }, 100);
  };

  const does = {
    open: v => full(v),
    beside: v => beside(v),
    try: v => say(TRY[+v][1]),
    back: () => open({}),
    close: () => closeSide(),
    comment: () => {
      V.ask = null;
      mode(!V.mode);
    },
    drop: () => {
      V.pick = null;
      popGone();
      draw();
    },
    send: sendNotes,
    unnote: v => {
      V.notes = V.notes.filter(c => c.key !== +v);
      renumber();
    },
    nope: () => {
      V.ask = null;
      draw();
    },
    yes: async () => {
      const a = V.ask;
      V.ask = null;
      draw();
      await a.go();
    },
    more: (_, el) =>
      popMenu(
        el,
        `${V.full ? act('beside', `${ic(I.chat)}Open beside the chat`, '', V.id) : act('open', `${ic(I.wide)}Open large`, '', V.id)}${page(V.id).sources.length ? act('fresh', `${ic(I.turn)}Read again now`) : ''}${V.full ? '' : act('pdf', `${ic(I.save)}Save as a PDF`)}${act('name', `${ic(I.name)}Rename`)}${page(V.id).versions.length > 1 ? act('past', `${ic(I.past)}Earlier versions`) : ''}<hr>${act('bin', `${ic(I.bin)}Delete page`)}`,
        'right',
      ),
    pdf: async () => {
      const me = V;
      if (me.pdf) return;
      me.pdf = true;
      draw();
      try {
        const r = await api('page-export', { id: me.id, as: 'pdf' });
        toast(r.said);
        api('reveal', { path: r.path }).catch(() => {});
      } finally {
        me.pdf = false;
        if (V === me) draw();
      }
    },
    fresh: () => fresh(true),
    name: () => {
      V.naming = true;
      draw();
      const i = V.root.querySelector('.pgname');
      i.focus();
      i.select();
    },
    past: () =>
      popMenu(
        V.root.querySelector('[data-g=more]'),
        `<div class="pgpast">${page(V.id)
          .versions.map((o, i) =>
            act(
              'to',
              `<span>${esc(o.what)}</span><small>${i ? when(o.at) : 'The one you see'}</small>`,
              '',
              o.v,
              i ? '' : ' disabled',
            ),
          )
          .join('')}</div>`,
        'right',
      ),
    to: async v => {
      await api('page-back', { id: V.id, v: +v });
      toast('Back to the earlier version');
    },
    bin: () => {
      const p = page(V.id);
      confirmed(
        `Delete “${p.title}”?`,
        'The page, its earlier versions and what you ticked or typed in it are gone for good.',
        'Delete page',
        async () => {
          await api('page-remove', { id: p.id });
          toast('Page deleted');
        },
        'Keep it',
      );
    },
  };
  function renumber() {
    const nos = V.notes.map(c => c.no ?? 0);
    draw();
    post({ type: 'pins', keep: nos });
    V.notes.forEach((c, i) => {
      c.no = i + 1;
    });
  }
  const pinNo = () =>
    V.notes.forEach((c, i) => {
      c.no ??= i + 1;
    });
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-g]');
    if (!t || t.disabled) return;
    if (t.closest('#menu')) closeMenu();
    if (t.dataset.g !== 'more' && t.dataset.g !== 'past') pinNo2();
    Promise.resolve()
      .then(() => does[t.dataset.g]?.(t.dataset.v, t))
      .catch(er => toast(er.message));
  });
  const pinNo2 = () => {
    if (V) pinNo();
  };
  document.addEventListener('submit', e => {
    if (e.target.matches('.pgpop')) {
      e.preventDefault();
      note(e.target.querySelector('textarea').value);
      if (V) pinNo();
    }
    if (e.target.matches('.pgnew')) {
      e.preventDefault();
      const t = $('pgask').value.trim();
      if (t) say(`Make me a page: ${t}`);
      else $('pgask').focus();
    }
  });
  document.addEventListener('keydown', e => {
    if (e.target.matches?.('.pgpop textarea')) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        e.target.form.requestSubmit();
      }
      if (e.key === 'Escape') {
        e.stopPropagation();
        does.drop();
      }
      return;
    }
    if (e.target.matches?.('.pgname')) {
      if (e.key === 'Enter') e.target.blur();
      if (e.key === 'Escape') {
        V.naming = false;
        draw();
      }
      return;
    }
    if (e.key === 'Escape' && alive() && V.mode) mode(false);
  });
  document.addEventListener('focusout', async e => {
    if (!e.target.matches?.('.pgname') || !V?.naming) return;
    const t = e.target.value.trim();
    const id = V.id;
    V.naming = false;
    if (t && t !== page(id).title) {
      page(id).title = t;
      await api('page-name', { id, title: t }).catch(er => toast(er.message));
    }
    draw();
  });

  const cardHtml = r => {
    const c = r.b.message.card;
    const a = r.b.agentId || cur;
    const first = c.v === 1;
    return `<div class="row"><button type="button" class="pgcard" data-g="beside" data-v="${esc(c.id)}">${picture({ ...c, agentId: a }, 'pgp')}<span class="pgm"><span><b>${esc(c.title)}</b><small>${first ? (c.deck ? `${c.slides} ${c.slides === 1 ? 'slide' : 'slides'} for you` : 'A page for you') : `${esc(c.what || 'Changed')}`}</small></span><i>Open</i></span></button></div>`;
  };
  const HIDE = /\n\n\(Page pg_\w+: [^\n]*\)$/;
  function menuOf(el) {
    const p = page(el.dataset.v);
    if (!p) return null;
    return {
      title: p.title,
      items: [
        { label: 'Open', icon: 'open', run: () => full(p.id) },
        p.deck ? null : { label: 'Open beside the chat', icon: 'chat', run: () => beside(p.id) },
        {
          label: 'Delete page',
          icon: 'trash',
          risky: true,
          run: async () => {
            await api('page-remove', { id: p.id });
            await BrokMore.gone(el);
            toast('Page deleted');
            await load();
            const box = $('page').querySelector('.pgl');
            if (box) paint(box, listHtml());
            BrokMore.back(el);
          },
        },
      ],
    };
  }
  window.BrokPages = {
    menuOf,
    say: (id, text) =>
      openAgent(id).then(() => {
        const i = $('input');
        i.value = text;
        grow();
        i.focus();
        i.setSelectionRange(text.length, text.length);
      }),
    popMenu: (el, html) => popMenu(el, html, 'right'),
    ic,
    I,
    open,
    beside,
    news,
    cardHtml,
    clean: t => t.replace(HIDE, ''),
    live: () => {
      if (alive()) {
        const p = page(V.id);
        if (p && !isLive(p.agentId)) V.sent = false;
        draw();
      }
    },
  };
})();
