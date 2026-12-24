(() => {
  const { esc, paint, calm } = Kit;
  const OUT = 'cubic-bezier(.23,1,.32,1)';
  const GLIDE = 'cubic-bezier(.2,0,0,1)';
  const ui = {
    list: null,
    routines: [],
    open: '',
    edit: '',
    ask: '',
    link: '',
    fault: '',
    loading: false,
    draft: null,
    was: {},
    agentId: '',
    leaving: {},
  };
  const GLOBE =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/></svg>';
  const MAIL =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7.5 8 6 8-6"/></svg>';
  const bot = id => byId(id) || { id, name: 'Bot', color: '', shape: '' };
  const face = (id, size) => Kit.face(bot(id), S.main, size);
  const mark = w =>
    w.kind === 'email' ? MAIL : w.kind === 'app' ? window.BrokApps.logo(w.app, w.where, 16) : GLOBE;
  const lower = t => t.charAt(0).toLowerCase() + t.slice(1);
  const ago = t => {
    const m = Math.round((Date.now() - t) / 60000);
    return m < 1
      ? 'just now'
      : m < 60
        ? `${m} min ago`
        : m < 1440
          ? `${Math.round(m / 60)} h ago`
          : `${Math.round(m / 1440)} d ago`;
  };
  const day = t => {
    const d = new Date(t);
    const n = new Date();
    const clock = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    return d.toDateString() === n.toDateString()
      ? clock
      : n - d < 6 * 864e5
        ? `${d.toLocaleDateString('en-GB', { weekday: 'short' })} ${clock}`
        : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  };
  const btn = (act, text, cls = '', v = '', more = '') =>
    `<button type="button" class="${cls === 'lnk' ? 'wlnk' : `btn ${cls}`}" data-w="${act}" data-v="${esc(v)}"${more}>${text}</button>`;
  const line = (marks, fresh) =>
    `<span class="wl" role="img" aria-label="${marks.filter(m => m === 1).length} changes in the last 24 hours">${marks.map((m, i) => `<i class="${m === -1 ? 'n' : m === 1 ? 'c' : m === 2 ? 'x' : ''}${i === marks.length - 1 && fresh ? ' new' : ''}"></i>`).join('')}</span>`;

  const fold = (on, inner) =>
    `<div class="wfold${on ? ' open' : ''}" data-k="more"><div${on ? '' : ' inert'}>${inner}</div></div>`;
  const seg = (label, list) => `<div class="wsg" role="group" aria-label="${label}">${list.join('')}</div>`;
  const pick = (act, on, text, v, n) =>
    `<button type="button" aria-pressed="${!!on}" data-w="${act}" data-v="${esc(v)}" data-k="${act}${n}">${esc(text)}</button>`;
  function choices(d, act, then = true) {
    const num = ['below', 'above'].includes(d.cond.is);
    const id = esc(d.id);
    return `<div class="wops"><span>Tell me when</span><div>${seg(
      'Tell me when',
      d.conds.map((c, i) => pick(act + '-is', c.is === d.cond.is, c.say, `${c.is}|${c.value ?? ''}`, i)),
    )}</div>
      ${num ? `<label for="wv-${id}">Amount</label><input class="wval" id="wv-${id}" inputmode="decimal" autocomplete="off" data-wc="${act}-value" data-v="${d.cond.is}" value="${esc(d.cond.value)}">` : ''}
      <span>Look</span><div>${seg(
        'How often',
        d.often.map((o, i) => pick(act + '-every', o.m === d.every, o.say, o.m, i)),
      )}</div>
      ${then ? `<label for="wt-${id}">Then</label><input id="wt-${id}" autocomplete="off" maxlength="400" placeholder="Only tell me. Or say what to do, such as check other shops" data-wc="${act}-then" value="${esc(d.then)}">` : ''}</div>`;
  }
  function setup(d, who) {
    const at = d.parts.find(p => p.path === d.part);
    const pic = d.picture && d.parts.some(p => p.w);
    const pct = n => (n * 100).toFixed(2) + '%';
    const pad = 0.006;
    const frame = at
      ? `left:${pct(Math.max(0.002, at.x - pad))};top:${pct(Math.max(0.003, at.y - pad * 1.6))};width:${pct(Math.min(0.996 - at.x + pad, at.w + pad * 2))};height:${pct(at.h + pad * 3.2)}`
      : 'left:.6%;top:1%;width:98.8%;height:98%';
    return `<div class="wa">${
      pic
        ? `<div class="wpeek"><div class="wbar">${esc(d.url.replace(/^https?:\/\/(www\.)?/, ''))}</div><div class="wpic"><img alt="How the page looks now" src="/brok/app/watch-picture?id=${esc(d.id)}&v=${d.picture}">${d.parts.map((p, i) => `<button type="button" class="wpt" data-k="p${i}" data-w="part" data-v="${esc(p.path)}" aria-pressed="${p.path === d.part}" aria-label="Watch “${esc(p.text)}”" style="left:${pct(p.x)};top:${pct(p.y)};width:${pct(p.w)};height:${pct(p.h)}"></button>`).join('')}<span class="wfr" style="${frame}"></span></div></div>
        <p class="whint">${d.part ? `Watching “${esc(at?.text || d.text)}”. Not that? Click another part. ${btn('part', 'Watch all of it', 'lnk')}` : 'Watching the whole page. Click a part to watch only that.'}</p>`
        : d.parts.length
          ? `<div class="wpicks" role="group" aria-label="What to watch">${d.parts.map((p, i) => `<button type="button" data-k="p${i}" data-w="part" data-v="${esc(p.path)}" aria-pressed="${p.path === d.part}">${esc(p.text)}</button>`).join('')}<button type="button" data-w="part" data-v="" aria-pressed="${!d.part}">All of the page</button></div>`
          : `<p class="whint">${d.kind === 'email' ? `${esc(d.where)}. Only unread email counts.` : d.count === null ? esc(d.text) : `${d.count} on the list now. ${d.kind === 'app' ? esc(d.where) : ''}`}</p>`
    }
      ${choices(d, 'd')}${who}${d.fault ? `<p class="wbad" role="alert">${esc(d.fault)}</p>` : ''}
      <div class="wgo">${btn('start', d.status === 'busy' ? 'Taking a first look' : 'Start watching', 'pri', d.id, d.status === 'busy' ? ' disabled' : '')}${btn('no', 'Not now', '', d.id)}</div></div>`;
  }

  const status = w =>
    w.busy
      ? ['Looking', '']
      : !w.on
        ? ['Paused', '']
        : w.fault
          ? [
              {
                signin: 'Needs you to sign in',
                lost: 'Cannot find that part',
                gone: 'The page is gone',
                blocked: 'The site says no',
                number: 'No number to read',
              }[w.fault.kind] || 'Cannot see it now',
              'bad',
            ]
          : w.last === 1 && Date.now() - w.lastAt < 36e5
            ? [`Changed ${ago(w.lastAt)}`, 'hot']
            : w.today
              ? [`${w.today} change${w.today > 1 ? 's' : ''} today`, '']
              : [`Nothing new, ${ago(w.lastAt)}`, ''];
  function rowHtml(w) {
    const open = ui.open === w.id;
    const [say, cls] = status(w);
    const old = ui.was[w.id];
    const fresh = old && old !== w.lastAt;
    const edit = ui.edit === w.id;
    const main =
      w.fault?.kind === 'signin'
        ? btn(
            'signin',
            w.kind === 'app' ? 'Sign in again' : `Sign in for ${esc(bot(w.agentId).name)}`,
            'pri',
            w.id,
          )
        : '';
    return `<div class="wi${w.busy ? ' looking' : ''}${w.on ? '' : ' paused'}" data-k="w-${esc(w.id)}"><button type="button" class="wr" data-w="open" data-v="${esc(w.id)}" aria-expanded="${open}">${face(w.agentId, 38)}<span class="wt-t"><b>${mark(w)}<span>${esc(w.name)}</span></b><small>${esc(w.where)}, ${esc(w.often)}</small></span>${line(w.marks, fresh)}<span class="wst ${cls}">${esc(say)}</span></button>
      ${fold(
        open,
        `<div class="wmore"><dl><dt>${w.fault ? 'What is wrong' : 'What it sees'}</dt><dd>${esc(w.fault?.text || w.sees || 'Nothing new')}</dd><dt>Tells you when</dt><dd>${esc(w.cond.say)}</dd><dt>If it changes</dt><dd>${w.then ? esc(w.then) : 'Only tells you'}</dd><dt>Who</dt><dd>${esc(bot(w.agentId).name)}</dd></dl>
        <div>${w.events.map(e => `<div class="wev${e.told ? '' : ' quiet'}"><time>${day(e.at)}</time><span>${esc(e.line)}</span></div>`).join('') || `<p class="dim" style="margin:0;color:var(--dim);font-size:12.5px">No changes since ${day(w.createdAt)}.</p>`}</div>
        ${edit ? `<div class="wedit">${choices({ ...w, often: [...new Set([5, 30, 1440, w.every])].sort((a, b) => a - b).map(m => ({ m, say: m === w.every ? w.often.replace(/^e/, 'E') : { 5: 'Every 5 minutes', 30: 'Every 30 minutes', 1440: 'Every day' }[m] })), conds: w.conds.some(c => c.is === w.cond.is) ? w.conds.map(c => (c.is === w.cond.is ? w.cond : c)) : [w.cond, ...w.conds] }, 'e')}</div>` : ''}
        <div class="wact">${ui.ask === w.id ? `<p>Stop watching this for good?</p>${btn('drop', 'Stop watching', 'pri', w.id)}${btn('keep', 'Keep it', '', w.id)}` : `${main}${btn('now', 'Look now', main ? '' : 'pri', w.id, w.busy ? ' disabled' : '')}${btn('edit', edit ? 'Done' : 'Change it', '', w.id)}${btn('pause', w.on ? 'Pause' : 'Start again', '', w.id)}${w.url ? btn('page', 'Open the page', '', w.url) : ''}${btn('stop', 'Stop watching', 'lnk', w.id)}`}</div></div>`,
      )}</div>`;
  }
  const routine = r => BrokRoutines.row(r);
  const TRY = [
    ['A price', 'Watch a price for me. Ask me first which page.'],
    [
      'Something in an app',
      'Watch one of my apps for me and tell me about anything new. Ask me first which app and what matters.',
    ],
    ['An email from someone', 'Tell me when an email arrives from a certain person. Ask me first who.'],
    [
      'News on a page',
      'Watch a web page for news and tell me when something is added. Ask me first which page.',
    ],
  ];
  function html() {
    if (BrokRoutines.ui.edit) return BrokRoutines.editor();
    const L = ui.list || [];
    const today = L.reduce((n, w) => n + w.today, 0);
    const R = ui.routines;
    const d = ui.draft;
    return `<div class="ph">Routines</div><div class="psub" role="status">${BrokRoutines.top(ui.routines) || `What your Bots keep an eye on, and what they do by themselves.`}</div>
      <form class="wnew${ui.fault ? ' bad' : ''}" data-k="new"><input id="wlink" aria-label="What should a Bot watch?" placeholder="Paste a link, or say what to keep an eye on" autocomplete="off" spellcheck="false" ${ui.fault ? 'aria-invalid="true" aria-describedby="wfault"' : ''}><button class="btn pri" ${ui.loading ? 'disabled' : ''}>Watch it</button></form>
      ${ui.fault ? `<p class="wsay" id="wfault" role="alert" data-k="fault">${esc(ui.fault)}</p>` : ''}
      ${
        ui.loading
          ? `<div class="wload looking" role="status" data-k="load">${face(S.main, 34)}<span>Having a look at the page</span><span class="wl" aria-hidden="true"></span></div>`
          : d
            ? `<section class="wset" data-k="set-${esc(d.id)}" aria-label="Start watching"><div class="wsh">${face(d.agentId, 38)}<h3>${esc(d.name)}</h3></div>${setup(
                d,
                S.agents.filter(a => !a.room).length > 1
                  ? `<div class="wops" style="margin-top:8px"><span style="line-height:42px">Who</span><div class="whos" role="group" aria-label="Who watches it">${S.agents
                      .filter(a => !a.room)
                      .map(
                        a =>
                          `<button type="button" data-w="who" data-v="${esc(a.id)}" data-k="b-${esc(a.id)}" aria-pressed="${a.id === d.agentId}" aria-label="${esc(a.name)}" title="${esc(a.name)}">${face(a.id, 30)}</button>`,
                      )
                      .join('')}</div></div>`
                  : '',
              )}</section>`
            : `<div class="wtry" data-k="try">${TRY.map(([t], i) => btn('try', t, 'lnk', i)).join('')}</div>`
      }
      ${L.length ? `<section data-k="list"><div class="wsec"><h2>Watching</h2><span>${today ? `${today} change${today > 1 ? 's' : ''} today` : 'All quiet today'}</span></div>${L.map(rowHtml).join('')}<p class="wnote" data-k="note">Each mark is half an hour of looks, pink when something changed. Looking uses no AI. A Bot only starts when there is something new for it to do.</p></section>` : ''}
      <section data-k="times"><div class="wsec"><h2>At set times</h2><button type="button" class="wlnk" data-ro="new">Start one when an email arrives</button></div>${R.length ? R.map(routine).join('') : `<div data-own="ideas" data-k="ideas">${dayIdeas()}</div>`}</section>`;
  }
  const here = () => view === 'routines' && document.querySelector('#page .wt');
  function draw() {
    const box = here();
    if (!box) return;
    paint(box, html());
    const list = box.querySelector('[data-k=ideas]');
    if (list && !list._w) {
      list._w = 1;
      wireIdeas(list, ui.agentId || S.main);
    }
    for (const w of ui.list || []) ui.was[w.id] = w.lastAt;
  }
  async function load() {
    const [a, b] = await Promise.all([
      api('watches', { agentId: ui.agentId }),
      api('overview').catch(() => ({ routines: [] })),
    ]);
    ui.list = a.list;
    ui.routines = ui.agentId ? b.routines.filter(r => r.agentId === ui.agentId) : b.routines;
  }
  let slow = 0;
  async function open(opts = {}) {
    if ('agentId' in opts && opts.agentId !== undefined) ui.agentId = opts.agentId || '';
    else if (!here()) ui.agentId = '';
    if (opts.item) ui.open = opts.item;
    if (!here()) BrokRoutines.ui.edit = null;
    if (opts.routine) BrokRoutines.ui.open = opts.routine;
    await load().catch(e => toast(e.message));
    if (view !== 'routines') return;
    const p = document.getElementById('page');
    if (!here()) {
      p.innerHTML = '<div class="wt"></div>';
      ui.was = {};
    }
    draw();
    clearInterval(slow);
    slow = setInterval(() => (here() ? draw() : clearInterval(slow)), 30000);
    if (opts.item)
      here()
        .querySelector(`[data-k="w-${CSS.escape(opts.item)}"]`)
        ?.scrollIntoView({ block: 'center' });
  }
  let due = 0;
  const news = () => {
    clearTimeout(due);
    due = setTimeout(() => {
      if (here())
        load()
          .then(draw)
          .catch(() => {});
    }, 120);
  };

  const say = async text => {
    await openAgent(ui.agentId || S.main);
    const i = document.getElementById('input');
    i.value = text;
    grow();
    i.focus();
    i.setSelectionRange(text.length, text.length);
  };
  const isLink = t =>
    /^(https?:\/\/)?([\w-]+\.)+[a-z]{2,}(:\d+)?([/?#]\S*)?$/i.test(t) || /^https?:\/\/\S+$/i.test(t);
  async function submit(input) {
    const t = input.value.trim();
    if (!t || ui.loading) return input.focus();
    ui.fault = '';
    if (!isLink(t)) {
      input.value = '';
      return say(`Keep an eye on this for me: ${t}`);
    }
    ui.loading = true;
    ui.draft = null;
    draw();
    try {
      ui.draft = await api('watch-draft', { link: t, agentId: ui.agentId || S.main });
      input.value = '';
    } catch (e) {
      ui.fault = e.message;
      if (!calm())
        input
          .closest('form')
          .animate(
            [
              { transform: 'none' },
              { transform: 'translateX(-6px)' },
              { transform: 'translateX(5px)' },
              { transform: 'none' },
            ],
            { duration: 280, easing: 'ease-out' },
          );
    } finally {
      ui.loading = false;
      draw();
    }
    if (ui.draft) here()?.querySelector('.wset')?.classList.add('up');
  }
  document.addEventListener('submit', e => {
    if (e.target.closest('.wnew')) {
      e.preventDefault();
      submit(e.target.querySelector('input'));
    }
  });

  const draftOf = el => {
    const row = el.closest('.wta');
    return row ? row.dataset.draft : ui.draft?.id;
  };
  async function setDraft(el, body) {
    const id = draftOf(el);
    const page = !el.closest('.wta');
    const d = await api('watch-draft-set', { id, ...body });
    if (page) {
      ui.draft = d;
      draw();
    }
  }
  const put = w => {
    const i = ui.list.findIndex(x => x.id === w.id);
    if (i >= 0) ui.list[i] = w;
    draw();
  };
  const does = {
    open: v => {
      ui.open = ui.open === v ? '' : v;
      ui.ask = '';
      ui.edit = '';
      draw();
    },
    edit: v => {
      ui.edit = ui.edit === v ? '' : v;
      draw();
    },
    try: v => say(TRY[+v][1]),
    page: v => window.open(v, '_blank', 'noopener'),
    all: () => openPage('routines'),
    part: (v, el) => setDraft(el, { part: v }),
    who: (v, el) => setDraft(el, { agentId: v }),
    'd-is': (v, el) => {
      const i = v.indexOf('|');
      return setDraft(el, { is: v.slice(0, i), value: v.slice(i + 1) });
    },
    'd-every': (v, el) => setDraft(el, { every: +v }),
    'e-is': v => {
      const i = v.indexOf('|');
      return api('watch-set', { id: ui.open, is: v.slice(0, i), value: v.slice(i + 1) }).then(put);
    },
    'e-every': v => api('watch-set', { id: ui.open, every: +v }).then(put),
    start: async (v, el) => {
      const page = !el.closest('.wta');
      const go = el.closest('.wgo');
      el.disabled = true;
      el.textContent = 'Taking a first look';
      try {
        const d = await api('watch-start', { id: v });
        if (page) {
          ui.draft = null;
          ui.open = d.watchId;
          await load();
          draw();
          toast(`${bot(d.agentId).name} is watching it now`);
        }
      } catch (e) {
        if (page) {
          ui.draft = { ...ui.draft, fault: e.message, status: 'ask' };
          draw();
        }
        if (go?.isConnected) {
          el.disabled = false;
          el.textContent = 'Start watching';
        }
      }
    },
    no: async (v, el) => {
      await api('watch-no', { id: v });
      if (!el.closest('.wta')) {
        ui.draft = null;
        draw();
      }
    },
    now: async v => {
      const w = ui.list.find(x => x.id === v);
      if (w) {
        w.busy = true;
        draw();
      }
      const from = Date.now();
      const r = await api('watch-now', { id: v });
      await new Promise(z => setTimeout(z, Math.max(0, 1100 - (Date.now() - from))));
      put(r);
    },
    pause: v => api('watch-set', { id: v, on: !ui.list.find(w => w.id === v).on }).then(put),
    stop: v => {
      ui.ask = v;
      draw();
      here()?.querySelector('.wact [data-w=keep]')?.focus();
    },
    keep: () => {
      ui.ask = '';
      draw();
    },
    drop: async v => {
      const el = here().querySelector(`[data-k="w-${CSS.escape(v)}"]`);
      await api('watch-remove', { id: v });
      ui.ask = '';
      ui.open = '';
      if (el && !calm())
        await el
          .animate(
            [
              { height: el.offsetHeight + 'px', opacity: 1 },
              { height: 0, opacity: 0, filter: 'blur(3px)' },
            ],
            { duration: 280, easing: OUT },
          )
          .finished.catch(() => {});
      ui.list = ui.list.filter(w => w.id !== v);
      draw();
    },
    signin: async v => {
      const r = await api('watch-signin', { id: v });
      if (r.page) openPage('settings', { view: 'plugins' });
    },
    quit: async v => {
      await api('watch-remove', { id: v });
      toast('Stopped watching');
    },
  };
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-w]');
    if (!t || t.disabled) return;
    Promise.resolve(does[t.dataset.w]?.(t.dataset.v, t)).catch(er => toast(er.message));
  });
  document.addEventListener('change', e => {
    const t = e.target.closest('[data-wc]');
    if (!t) return;
    const [who, what] = t.dataset.wc.split('-');
    const body = what === 'value' ? { is: t.dataset.v, value: t.value } : { then: t.value };
    Promise.resolve(
      who === 'd' ? setDraft(t, body) : api('watch-set', { id: ui.open, ...body }).then(put),
    ).catch(er => toast(er.message));
  });

  function askHtml(r) {
    const d = r.b.message.draft;
    const n = esc(bot(d.agentId).name);
    const st = d.status === 'busy' ? 'ask' : d.status;
    const inner =
      st === 'ask'
        ? setup(d, '')
        : st === 'on'
          ? `<div class="won" role="status">${face(d.agentId, 44)}<div><h4>${n} is watching ${esc(d.name)}</h4><p>${d.text && d.part ? `It says “${esc(d.text)}” now. ` : ''}${n} looks ${esc(lower(d.often.find(o => o.m === d.every)?.say || ''))} and tells you when: ${esc(lower(d.conds.find(c => c.is === d.cond.is)?.say || ''))}.</p><div class="wgo">${btn('all', 'See all it watches')}</div></div></div>`
          : `<p class="whint" style="margin:0;color:var(--dim)">You chose not to watch ${esc(d.name)}.</p>`;
    return `<div class="row wta" data-morph="w" data-row="${esc(r.id)}" data-draft="${esc(d.id)}" data-st="${st}">${st === 'ask' ? `<section aria-label="Start watching ${esc(d.name)}">${inner}</section>` : inner}</div>`;
  }
  function morph(el, fresh) {
    const box = document.getElementById('chat');
    const stick = box.scrollHeight - box.scrollTop - box.clientHeight < 140;
    const h = el.offsetHeight;
    const was = el.dataset.st;
    el.dataset.st = fresh.dataset.st;
    if (was !== el.dataset.st) el.classList.add('up');
    paint(el, fresh.innerHTML);
    const to = el.offsetHeight;
    if (to !== h && !calm())
      el.animate(
        [
          { height: h + 'px', overflow: 'hidden' },
          { height: to + 'px', overflow: 'hidden' },
        ],
        { duration: 280, easing: GLIDE },
      );
    if (stick)
      requestAnimationFrame(() => {
        box.scrollTop = box.scrollHeight;
      });
  }
  function changeHtml(r) {
    const c = r.b.message.card;
    const one = c.to && !(c.added.length > 1);
    const long = (c.from + c.to).length > 34;
    const fresh = Date.now() - c.at < 8000;
    return `<div class="row wta"><div class="wdif${fresh ? ' fresh' : ''}" role="status"><h4>${esc(c.name)}, ${esc(c.where)}, ${day(c.at)}</h4>${one ? `<div class="wv2${long ? ' long' : ''}">${c.from ? `<s><span class="vh">It was </span>${esc(c.from)}</s>` : ''}<b><span class="vh">Now </span>${esc(c.to)}</b></div>` : `<ul>${c.gone.map((l, i) => `<li class="g" style="--i:${i}"><span class="vh">Gone: </span>${esc(l)}</li>`).join('')}${c.added.map((l, i) => `<li style="--i:${i}"><span class="vh">New: </span>${esc(l)}</li>`).join('')}</ul>`}${c.idle ? `<p>${esc(c.idle)}</p>` : ''}
      <div class="wgo">${c.url ? btn('page', 'Open the page', 'pri', c.url) : ''}${btn('quit', 'Stop watching', 'lnk', c.id)}</div></div></div>`;
  }
  function menuOf(el) {
    const w = ui.list?.find(x => 'w-' + x.id === el.dataset.k);
    if (!w) return null;
    return {
      title: w.name,
      items: [
        { label: 'Look now', icon: 'search', off: w.busy, run: () => does.now(w.id) },
        { label: w.on ? 'Pause' : 'Start again', icon: w.on ? 'pause' : 'play', run: () => does.pause(w.id) },
        w.url ? { label: 'Open the page', icon: 'open', run: () => does.page(w.url) } : null,
        {
          label: 'Stop watching and delete',
          icon: 'trash',
          risky: true,
          run: async () => {
            await api('watch-remove', { id: w.id });
            await BrokMore.gone(el);
            toast('Stopped watching');
            await load();
            draw();
            BrokMore.back(el);
          },
        },
      ],
    };
  }
  window.BrokWatch = {
    open,
    menuOf,
    news,
    askHtml,
    changeHtml,
    morph,
    ui,
    redraw: () => draw(),
    reload: () => load(),
  };
})();
