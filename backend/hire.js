window.BrokHire = (() => {
  const { esc, paint } = Kit;
  const { face, ARROW } = BrokWeek.parts;
  const MAIN_FACE = { id: 'brok', name: 'Brok', shape: 'teardrop', color: 'magenta' };
  let page = null;

  const alive = me => page === me && me.root.isConnected;
  const button = (press, text, id = '', cls = 'btn', more = '') =>
    `<button type="button" class="${cls}" data-hire="${press}" data-v="${esc(id)}"${more}>${text}</button>`;
  const nameOf = bot => byId(page.added[bot.id])?.name || bot.name;

  function row(bot, title, text, { suggested = false } = {}) {
    if (bot.agentId)
      return `<div class="hirerow" data-k="${esc(bot.id)}">${face(bot)}<div><h3>${esc(byId(bot.agentId)?.name || bot.name)} can do that</h3><p>Already on your team. ${esc(bot.what)}</p></div><div class="hireacts">${button('talkto', 'Open chat', bot.agentId)}</div></div>`;
    const here = page.added[bot.id];
    const buttons = here
      ? button('hello', 'Say hello', bot.id) + button('undo', 'Undo', bot.id, 'mclk')
      : button('add', `Add ${esc(bot.name)}`, bot.id, 'btn', page.adding === bot.id ? ' disabled' : '') +
        (suggested ? button('no', 'Not for me', bot.id, 'mclk') : '');
    const heading = here ? `${nameOf(bot)} is on your team` : title;
    const note = here ? `First job: ${bot.first}. It starts when you say yes.` : text;
    return `<div class="hirerow${here ? ' joined' : ''}" data-k="${esc(bot.id)}">${face(bot)}<div><h3>${esc(heading)}</h3><p>${esc(note)}</p></div><div class="hireacts">${buttons}</div></div>`;
  }
  function foundHtml() {
    if (page.busy)
      return `<div class="hirerow" data-k="busy"><span class="bob">${face(MAIN_FACE)}</span><div><h3 role="status">Let me think who could do that</h3><p>This takes a few seconds.</p></div></div>`;
    if (!page.found) return '';
    if (!page.found.bots.length)
      return `<div class="hirerow" data-k="ask">${face(MAIN_FACE)}<div><h3>Tell me a little more</h3><p>${esc(page.found.ask || 'What would you hand over first, and how often does it come up? Then I can make a Bot for exactly that.')}</p></div><div class="hireacts">${button('talk', 'Talk it over')}</div></div>`;
    return page.found.bots
      .map(bot =>
        row(bot, `${bot.name}: ${bot.purpose}`, `${bot.what}${bot.mail ? ' Needs your email.' : ''}`),
      )
      .join('');
  }
  function ideasHtml() {
    const { ideas } = page;
    if (!ideas) return '<p class="quiet1" role="status">Looking at what you asked lately…</p>';
    if (ideas.off)
      return `<p class="quiet1">Suggestions are off. ${button('ideas', 'Turn them on', 'on', 'mclk')}</p>`;
    const rows = ideas.list.map(bot => row(bot, bot.title, bot.text, { suggested: true })).join('');
    const none =
      '<p class="quiet1">Nothing for now. Brok suggests someone here when it sees you ask for the same thing again and again.</p>';
    return `${rows || none}<p class="small1">Brok only looks at your chats with Brok for this, at most once a day, and only when you open this page. ${button('ideas', 'Stop suggesting', '', 'mclk')}</p>`;
  }
  function draw() {
    if (!page?.root.isConnected) return;
    paint(
      page.root,
      `<div class="ph">Who do you need?</div><div class="psub">Say what takes too much of your time, and Brok finds the right Bot or makes one.</div>
      <form class="hireask"><input id="hireText" aria-label="What takes too much of your time" placeholder="I keep losing track of my parcels" autocomplete="off" maxlength="600"><button aria-label="Find a Bot"${page.busy ? ' disabled' : ''}>${ARROW}</button></form>
      <div aria-live="polite">${foundHtml()}</div>
      <h2>From what you asked Brok lately</h2><div>${ideasHtml()}</div>
      <div class="hireother">${button('make', 'Make one yourself', '', 'mclk')}${button('ready', 'See ready made Bots', '', 'mclk')}${button('room', 'New group room', '', 'mclk')}</div>`,
    );
  }
  async function loadIdeas(me) {
    const ideas = await api('helpers-lately').catch(() => ({ list: [] }));
    if (!alive(me)) return;
    me.ideas = ideas;
    draw();
  }
  function open() {
    showPage();
    view = 'hire';
    renderTop();
    const holder = $('page');
    holder.innerHTML = '<div class="hire"></div>';
    holder.scrollTop = 0;
    page = { root: holder.firstChild, found: null, busy: false, adding: '', ideas: null, added: {} };
    draw();
    enter(holder);
    $('hireText').focus({ preventScroll: true });
    return loadIdeas(page);
  }
  async function find() {
    const me = page;
    const text = $('hireText').value.trim();
    if (!text) return $('hireText').focus();
    if (me.busy) return;
    me.busy = true;
    draw();
    try {
      me.found = await api('helpers-suggest', { text });
    } finally {
      me.busy = false;
      if (alive(me)) draw();
    }
  }

  const PRESSES = {
    add: async id => {
      const me = page;
      if (me.adding) return;
      me.adding = id;
      draw();
      try {
        const bot = await api('helpers-add', { id });
        await refresh();
        me.added[id] = bot.id;
      } finally {
        me.adding = '';
        if (alive(me)) draw();
      }
    },
    undo: async id => {
      const me = page;
      await api('ready-undo', { id: me.added[id] });
      delete me.added[id];
      await refresh();
      draw();
    },
    hello: async id => {
      const agentId = page.added[id];
      await openAgent(agentId);
      await api('ready-hello', { id: agentId });
    },
    talkto: id => openAgent(id),
    no: async id => {
      await api('helpers-no', { id });
      const remove = () => {
        page.ideas.list = page.ideas.list.filter(bot => bot.id !== id);
        draw();
      };
      const line = page.root.querySelector(`.hirerow[data-k="${CSS.escape(id)}"]`);
      if (!line || Kit.calm()) return remove();
      const leaving = line.animate([{}, { opacity: 0, transform: 'translateX(18px)' }], {
        duration: 180,
        easing: 'ease-out',
      });
      leaving.onfinish = remove;
    },
    ideas: async on => {
      const me = page;
      await api('helpers-ideas', { on: !!on });
      me.ideas = on ? null : { off: true, list: [] };
      draw();
      if (on) await loadIdeas(me);
    },
    talk: async () => {
      const text = $('hireText').value.trim();
      await openAgent(S.main);
      $('input').value = `I would like a Bot for this: ${text}`;
      grow();
      $('input').focus();
    },
    make: () => newBot(),
    ready: () => openPage('ready'),
    room: () => newRoom(),
  };
  const failed = error => toast(error.message);
  document.addEventListener('click', event => {
    const pressed = event.target.closest('[data-hire]');
    if (!pressed || pressed.disabled || !page) return;
    Promise.resolve(PRESSES[pressed.dataset.hire](pressed.dataset.v)).catch(failed);
  });
  document.addEventListener('submit', event => {
    if (!event.target.matches('.hireask')) return;
    event.preventDefault();
    find().catch(failed);
  });
  return { open };
})();
