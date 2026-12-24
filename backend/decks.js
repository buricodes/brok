window.BrokDecks = (() => {
  const { esc, paint, calm } = Kit;
  const D = DeckDraw;
  const NAMES = Object.keys(D.LOOKS);
  document.head.append(Object.assign(document.createElement('style'), { textContent: D.CSS }));
  let V = null;
  const src = id => n => `/brok/app/page-image/${id}/${n}`;
  const b = (v, t, cls = '', x = '', more = '') =>
    `<button type="button" class="${cls}" data-dk="${v}" data-v="${esc(x)}"${more}>${t}</button>`;
  const alive = me => V && (!me || V === me) && V.root.isConnected;
  const thumb = p => D.draw(p.first, 0, p.deck, src(p.id));
  const who = () => byId(V.p.agentId)?.name || 'Brok';
  function html() {
    const { p, s, i, look } = V;
    const n = s.length;
    return `<div class="dkh" data-k="h">${b('back', BrokPages.ic(BrokPages.I.back, 18), 'round pgb', '', ' aria-label="Back to Pages" title="Back to Pages"')}<h1 title="${esc(p.title)}">${esc(p.title)}</h1><span class="dks1" role="status">${V.saved ? `${esc(V.saved.said)} ${b('show', 'Show', 'mclk')}` : V.saving ? 'Saving…' : ''}</span>${b('ask', `Ask ${esc(who())} to change it`, 'mclk dkask')}${b('play', 'Present', 'btn')}${b('save', `${BrokPages.ic(BrokPages.I.save, 15)}Save`, 'btn pri', '', ` aria-haspopup="menu"${V.saving ? ' disabled' : ''}`)}</div>
      <div class="dkm" data-k="m"><div class="dkst" tabindex="-1" aria-live="polite" aria-label="Slide ${i + 1} of ${n}"><div class="dkw ${V.an}" data-k="s${i}${look}${V.seen}">${D.draw(s[i], i, look, src(p.id))}</div></div></div>
      ${s[i].note ? `<p class="dknote" data-k="note">${esc(s[i].note)}</p>` : ''}
      <div class="dkf" data-k="f"><div class="dkstrip" role="group" aria-label="Slides">${s.map((x, k) => b('at', D.draw(x, k, look, src(p.id)), k === i ? 'on' : '', k, ` data-k="t${k}" aria-pressed="${k === i}" aria-label="Slide ${k + 1}: ${esc(x.title || x.quote)}"`)).join('')}</div>
      <div class="dkl"><p>Look: ${D.LOOKS[look].name}</p><div role="group" aria-label="Look">${NAMES.map(k => b('look', D.draw(s[0], 0, k, src(p.id)), k === look ? 'on' : '', k, ` data-k="${k}" aria-pressed="${k === look}" aria-label="${D.LOOKS[k].name}" title="${D.LOOKS[k].name}"`)).join('')}</div></div></div>`;
  }
  function draw() {
    if (!alive()) return;
    const strip = V.root.querySelector('.dkstrip');
    const was = strip?.scrollLeft;
    paint(V.root, html());
    fit();
    const now = V.root.querySelector('.dkstrip');
    const on = now.querySelector('.on');
    if (was) now.scrollLeft = was;
    if (on.offsetLeft < now.scrollLeft || on.offsetLeft + on.offsetWidth > now.scrollLeft + now.clientWidth)
      now.scrollTo({
        left: on.offsetLeft - now.clientWidth / 2 + on.offsetWidth / 2,
        behavior: calm() ? 'instant' : 'smooth',
      });
  }
  function fit() {
    const m = V?.root.querySelector('.dkst');
    if (!m) return;
    const full = document.fullscreenElement === m;
    const w = full ? innerWidth : Math.min(m.parentElement.clientWidth, 1040);
    const h = full ? innerHeight : m.parentElement.clientHeight;
    m.style.setProperty('--w', `${Math.floor(Math.min(w, (h * 16) / 9))}px`);
  }
  function to(i) {
    if (!alive() || i === V.i || !V.s[i]) return;
    V.an = i > V.i ? 'dk-n' : 'dk-p';
    V.i = i;
    draw();
  }
  async function open(p) {
    let d;
    try {
      d = await api('deck', { id: p.id });
    } catch (e) {
      return toast(e.message);
    }
    showPage('frame-page dkpage');
    view = 'pages';
    renderTop();
    const root = document.createElement('section');
    root.className = 'dk';
    $('page').replaceChildren(root);
    V = { root, p, s: d.slides, look: d.look, v: d.v, i: 0, an: '', seen: 0 };
    draw();
    enter(root, 0);
    new ResizeObserver(() => {
      if (alive()) fit();
    }).observe(root);
  }
  async function news() {
    const me = V;
    if (!alive(me)) return;
    let d;
    try {
      d = await api('deck', { id: me.p.id });
    } catch {
      V = null;
      return BrokPages.open({});
    }
    if (!alive(me) || (d.v === me.v && d.look === me.look)) return;
    const { list } = await api('pages');
    if (!alive(me)) return;
    const first = d.slides.findIndex((s, i) => JSON.stringify(s) !== JSON.stringify(me.s[i]));
    Object.assign(me, {
      p: list.find(p => p.id === me.p.id) || me.p,
      s: d.slides,
      v: d.v,
      look: d.look,
      an: 'dk-k',
      seen: me.seen + 1,
      i: Math.min(first < 0 ? me.i : first, d.slides.length - 1),
    });
    draw();
  }
  async function save(as) {
    const me = V;
    if (me.saving) return;
    me.saving = true;
    me.saved = null;
    draw();
    try {
      me.saved = await api('page-export', { id: me.p.id, as });
    } catch (e) {
      toast(e.message);
    } finally {
      me.saving = false;
      if (alive(me)) draw();
    }
  }
  const does = {
    back: () => BrokPages.open({}),
    at: v => to(+v),
    show: () => api('reveal', { path: V.saved.path }),
    look: async v => {
      if (v === V.look) return;
      const me = V;
      const was = me.look;
      me.look = v;
      me.an = 'dk-k';
      draw();
      try {
        await api('deck-look', { id: me.p.id, look: v });
      } catch (e) {
        me.look = was;
        if (alive(me)) draw();
        toast(e.message);
      }
    },
    ask: () => BrokPages.say(V.p.agentId, `On slide ${V.i + 1} of “${V.p.title}”: `),
    play: () => {
      const m = V.root.querySelector('.dkst');
      V.an = '';
      return m.requestFullscreen().then(() => m.focus({ focusVisible: false }));
    },
    save: (_, el) =>
      BrokPages.popMenu(
        el,
        `${b('as', 'PDF<small>To send or print</small>', '', 'pdf')}${b('as', 'PowerPoint<small>Text stays editable</small>', '', 'pptx')}${b('as', 'Pictures<small>One for each slide</small>', '', 'png')}`,
      ),
    as: save,
  };
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-dk]');
    if (t && !t.disabled && V) {
      if (t.closest('#menu')) closeMenu();
      return void Promise.resolve()
        .then(() => does[t.dataset.dk](t.dataset.v, t))
        .catch(er => toast(er.message));
    }
    if (alive() && document.fullscreenElement?.contains(e.target))
      to(V.i + (e.clientX < innerWidth * 0.3 ? -1 : 1));
  });
  document.addEventListener('keydown', e => {
    if (
      !alive() ||
      e.metaKey ||
      e.ctrlKey ||
      e.altKey ||
      /^(INPUT|TEXTAREA)$/.test(e.target.nodeName) ||
      $('modal').classList.contains('show') ||
      $('menu')?.classList.contains('show')
    )
      return;
    const full = !!document.fullscreenElement;
    const d = {
      ArrowRight: 1,
      PageDown: 1,
      ArrowLeft: -1,
      PageUp: -1,
      ...(full ? { ' ': 1, Enter: 1 } : {}),
    }[e.key];
    if (d) {
      e.preventDefault();
      to(V.i + d);
    }
    if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      to(e.key === 'Home' ? 0 : V.s.length - 1);
    }
  });
  document.addEventListener('fullscreenchange', () => {
    if (alive()) {
      V.an = '';
      draw();
    }
  });
  return { open, news, thumb };
})();
