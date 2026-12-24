window.BrokRoutines = (() => {
  const { esc } = Kit;
  const ui = { open: '', edit: null, start: null, busy: '' };
  const bot = id => byId(id) || { id, name: 'Bot' };
  const face = (id, n) => Kit.face(bot(id), S.main, n);
  const clock = t => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const same = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
  const at = t => {
    const n = Date.now();
    return same(t, n)
      ? clock(t)
      : same(t, n + 864e5)
        ? `tomorrow ${clock(t)}`
        : same(t, n - 864e5)
          ? `yesterday ${clock(t)}`
          : Math.abs(t - n) < 6 * 864e5
            ? `${new Date(t).toLocaleDateString('en-GB', { weekday: 'short' })} ${clock(t)}`
            : new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  };
  const up = s => s.charAt(0).toUpperCase() + s.slice(1);
  const lasted = r => {
    const s = Math.max(1, Math.round((r.end - r.at) / 1000));
    return s < 90 ? `${s} seconds` : `${Math.round(s / 60)} minutes`;
  };
  const btn = (act, text, cls = '', v = '', more = '') =>
    `<button type="button" class="${cls === 'lnk' ? 'wlnk' : `btn ${cls}`}" data-ro="${act}" data-v="${esc(v)}"${more}>${text}</button>`;
  const NUM = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
  const num = n => NUM[n] || String(n);

  const last = r => r.look.runs.at(-1);
  const running = r => last(r)?.s === 'running';
  const needs = r => r.enabled && !running(r) && (r.look.hold ? !r.look.hold.skip : last(r)?.s === 'failed');
  function status(r) {
    const h = r.look.hold;
    const l = last(r);
    if (l?.s === 'running') return ['Running now', ''];
    if (!r.enabled) return ['Paused', ''];
    if (h?.skip) return [`Paused until ${same(h.next, Date.now() + 864e5) ? 'tomorrow' : at(h.next)}`, ''];
    if (h?.kind === 'signin') return ['Needs you to sign in', 'am'];
    if (h?.next > Date.now()) return [`Failed, next try ${at(h.next)}`, 'am'];
    if (l?.s === 'failed') return [`Failed ${at(l.at)}`, 'am'];
    if (l) return [`Done ${same(l.end || l.at, Date.now()) ? 'at ' : ''}${at(l.end || l.at)}`, ''];
    return [r.look.next ? `Starts ${at(r.look.next)}` : 'Has not run yet', ''];
  }
  const marks = r =>
    `<span class="hs" role="img" aria-label="${r.look.runs.length ? `Last ${r.look.runs.length} runs, ${r.look.runs.filter(x => x.s === 'failed').length} failed` : 'No runs yet'}">${r.look.runs.map((x, i) => `<i data-k="${x.at}" class="${x.s === 'failed' ? 'z' : x.s === 'running' ? 'nw' : ''}" style="--i:${i}"></i>`).join('')}</span>`;
  function road(r) {
    const h = r.look.hold;
    const tries = h.tries.slice(-3);
    const more = h.ahead.map((t, i) => [
      t,
      i === h.ahead.length - 1 && t === r.look.next ? 'As usual' : i ? 'If needed' : 'Next try',
      i ? '' : 'nx',
    ]);
    const all = [...tries.map((t, i) => [t, i ? 'Still no' : 'Turned away', 'no1']), ...more];
    const step = 88 / Math.max(1, all.length - 1);
    return `<div class="wy" style="--w:${((tries.length - 1) * step).toFixed(1)}%" data-k="road"><i class="fill"></i>${all.map(([t, say, c], i) => `<span class="${c}" data-k="p${i}" style="--x:${(i * step).toFixed(1)}%;--i:${i}"><b>${esc(up(same(t, Date.now()) ? clock(t) : same(t, Date.now() + 864e5) ? (say === 'As usual' ? 'Tomorrow' : clock(t)) : at(t)))}</b>${say}</span>`).join('')}</div>`;
  }
  function inside(r) {
    const h = r.look.hold;
    const n = esc(bot(r.agentId).name);
    const l = last(r);
    const busy = ui.busy === r.automationId || running(r);
    const id = r.automationId;
    const run = (text = 'Run now', cls = '', act = 'run') =>
      btn(act, busy ? 'Running' : text, cls, id, busy ? ' disabled' : '');
    const pause = btn('on', r.enabled ? 'Pause' : 'Start it', r.enabled ? '' : 'pri', id);
    const page = h?.url ? btn('page', 'Open the page', '', h.url) : '';
    if (running(r))
      return l.c
        ? `<h3 class="rup">Signed in. ${n} is catching up</h3><p class="rmut">It does everything it missed in one go.</p>`
        : `<h3 class="rup">${n} is on it now</h3><p class="rmut">Started ${at(l.at)}. The result comes to your inbox or the chat.</p><div class="ract">${btn('chat', `Open the chat`, '', r.agentId)}</div>`;
    if (!r.enabled)
      return `<h3>Paused</h3><p class="rmut">${l?.s === 'failed' && l.why ? `The last run failed: ${esc(l.why)} ` : ''}Nothing runs until you start it again.</p><div class="ract">${pause}${run('Run once')}</div>`;
    if (h?.skip)
      return `<h3 class="rup">Left alone until ${same(h.next, Date.now() + 864e5) ? 'tomorrow' : at(h.next)}</h3><p class="rmut">${esc(h.what)}</p><div class="ract">${btn('back', 'Try sooner', '', id)}${page}</div>`;
    if (h?.kind === 'signin') {
      const where = esc(h.mail || h.site || 'a website');
      const miss = h.missed + h.tries.length;
      const lost =
        miss > 1
          ? `${num(miss)} runs could not do their work since ${at(h.since)}.`
          : `The run ${same(h.since, Date.now()) ? 'at' : 'on'} ${at(h.since)} could not do its work.`;
      if (h.app)
        return `<h3>${where} has signed you out</h3><p class="rmut">${h.mail ? '' : lost} Once you are signed in, ${n} does the missed work in one go.</p><div class="ract">${btn('sign', `${window.BrokApps?.logo?.(h.app, h.site, 15) || ''}${ui.start === id ? 'Waiting for your browser' : `Sign in to ${where}`}`, 'pri', id)}${btn('skip', 'Leave it for now', 'lnk', id)}</div>`;
      if (h.mail)
        return `<h3>${where} does not let Brok in</h3><p class="rmut">The password for it stopped working. Connect it again and ${n} reads what came in since then.</p><div class="ract">${btn('mail', 'Connect it again', 'pri', h.mail)}</div>`;
      return `<h3>${n} is signed out of ${where}</h3><p class="rmut">${esc(h.what)} ${lost} Sign in on ${n}'s computer, then ${n} does the missed work in one go.</p><div class="ract">${btn('desk', `Sign in on ${n}'s computer`, 'pri', r.agentId)}${btn('signed', 'I have signed in', '', id)}${btn('skip', 'Leave it for now', 'lnk', id)}</div>`;
    }
    if (h?.kind === 'blocked')
      return `<h3>${esc(h.site || 'The site')} is turning ${n} away</h3><p class="rmut">${esc(h.what)} ${n} leaves a longer pause after each try, so it does not make things worse.</p>${h.ahead.length ? road(r) : `<p class="rmut">${num(h.tries.length)} tries did not work. ${r.look.next ? `The next run is as usual, ${at(r.look.next)}.` : ''}</p>`}<div class="ract">${run('Try now', 'pri', 'now')}${page}${h.next ? btn('skip', 'Wait until tomorrow', 'lnk', id) : ''}</div>`;
    if (h?.kind === 'missing')
      return `<h3>${n} cannot find ${h.site ? `what it needs on ${esc(h.site)}` : 'what it needs'}</h3><p class="rmut">${esc(h.what)} Tell ${n} where to look now, or pause this routine.</p><div class="ract">${btn('chat', `Tell ${n}`, 'pri', r.agentId)}${run('Try again', '', 'now')}${page}${btn('on', 'Pause', 'lnk', id)}</div>`;
    if (h || l?.s === 'failed')
      return `<h3>The last run did not finish</h3><p class="rmut">${esc(h?.what || l.why || 'Brok does not know why.')}${h?.next > Date.now() ? ` It tries again ${same(h.next, Date.now()) ? 'at ' : ''}${at(h.next)}.` : r.look.next ? ` The next run is as usual, ${at(r.look.next)}.` : ''}</p><div class="ract">${run('Try now', 'pri', 'now')}${btn('chat', 'Open the chat', '', r.agentId)}${btn('on', 'Pause', 'lnk', id)}</div>`;
    const good = (() => {
      let k = 0;
      for (const x of [...r.look.runs].reverse()) {
        if (x.s !== 'completed') break;
        k++;
      }
      return k;
    })();
    return `${only(r)}<h3>${!l ? 'Has not run yet' : l.c ? `All caught up` : 'All good'}</h3><p class="rmut">${!l ? (r.look.next ? `It starts ${at(r.look.next)}.` : 'It starts when something comes in.') : `${good > 1 ? `${num(good)} runs in a row without a problem. ` : ''}The last one took ${lasted(l)}.`}</p><div class="ract">${run()}${pause}${btn('chat', 'Open the chat', 'lnk', r.agentId)}</div>`;
  }
  const only = r =>
    !r.look.on
      ? ''
      : `<p class="ronly">${r.look.on === 'email' ? 'Starts when an email arrives' : 'Starts when its web link is called'}${r.look.only ? `, ${r.look.on === 'link' ? 'only when it talks ' : 'only '}${esc(r.look.only)}` : r.look.on === 'email' ? ', any email' : ', every time'}. ${r.look.passed ? `${r.look.passed.toLocaleString('en-GB')} did not fit and used no AI. ` : ''}${btn('when', 'Change', 'lnk', r.automationId)}</p>`;
  const row = r => {
    const open = ui.open === r.automationId;
    const [say, cls] = status(r);
    const busy = running(r);
    return `<div class="rt${busy ? ' busy' : ''}${r.enabled ? '' : ' off'}" data-k="r-${esc(r.automationId)}"><button type="button" class="rth" data-ro="open" data-v="${esc(r.automationId)}" aria-expanded="${open}">${face(r.agentId, 38)}<span class="wt-t"><b><span>${esc(r.name)}</span></b><small>${esc(r.look.on === 'email' && r.look.only ? `When an email arrives, ${r.look.only}` : r.triggerDescription || '')}</small></span>${marks(r)}<span class="rs ${cls}">${esc(say)}</span></button><div class="wfold${open ? ' open' : ''}" data-k="more"><div${open ? '' : ' inert'}><div class="rin" data-k="in">${open || ui.was === r.automationId ? inside(r) : ''}</div></div></div></div>`;
  };
  const top = list => {
    const n = list.filter(needs).length;
    return n
      ? `${num(n)} ${n === 1 ? 'needs' : 'need'} a look. ${list.length > n ? `The ${list.length - n === 1 ? 'other is' : 'rest are'} running as usual.` : ''}`
      : '';
  };

  const ABOUT = [
    ['about anything', null],
    ['about an invoice', ['invoice', 'receipt', 'payment due']],
    ['about a meeting', ['meeting', 'appointment', 'call', 'reschedule']],
    ['about an order', ['order', 'delivery', 'shipped', 'parcel']],
  ];
  const DOES = [
    'tells me what it says in one line',
    'saves the file and tells me what is in it',
    'writes me a reply to check',
    'puts it on my list',
  ];
  const list = l => (l.length > 1 ? `${l.slice(0, -1).join(', ')} or ${l.at(-1)}` : l[0]);
  const who = w => (w?.from ? `from ${list(w.from)}` : w?.known ? 'from someone I know' : 'from anyone');
  const topic = w => {
    const hit = ABOUT.find(a => JSON.stringify(a[1]) === JSON.stringify(w?.about ?? null));
    return hit ? hit[0] : `about ${list(w.about.map(a => `“${a}”`))}`;
  };
  const slot = (k, words, label) =>
    `<button type="button" class="slot" data-ro="slot" data-v="${k}" aria-haspopup="menu" aria-label="${esc(`${label}: ${words}. Click to change`)}"><span data-k="${esc(words)}">${esc(words)}</span></button>`;
  const CLIP =
    '<svg class="clip" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="Has a file"><path d="M20 11l-8.500 8.500a5 5 0 0 1-7-7L13 4a3.400 3.400 0 0 1 4.800 4.800L9.500 17a1.700 1.700 0 0 1-2.400-2.400L15 7"/></svg>';
  const sender = f =>
    String(f || '')
      .replace(/\s*<[^>]*>\s*$/, '')
      .replace(/^"|"$/g, '') || f;
  function editor() {
    const e = ui.edit;
    const w = e.when;
    const name = esc(bot(e.agentId).name);
    const hits = e.list.filter(m => m.hit).length;
    const link = e.on === 'link';
    const head = `<button type="button" class="wlnk rback" data-ro="leave">Back to Routines</button><div class="ph">Only when it matters</div><div class="psub">${e.none ? 'Start a Bot when a certain email arrives.' : link ? 'The Bot starts only when the words fit.' : 'Click the pink words to change them.'}</div>`;
    if (e.loading)
      return `${head}<div class="wload looking" role="status">${face(e.agentId, 34)}<span>Looking at your last emails</span></div>`;
    if (e.none)
      return `${head}<h3 class="rh3">No email account yet</h3><p class="rmut">Connect one and you can try this against the emails you already have.</p><div class="ract">${btn('mail', 'Connect my email', 'pri')}</div>`;
    const words = `<form class="rwords" data-k="words" data-ro-form="words"><input aria-label="${link ? 'Words it must mention' : 'Say it in your own words'}" maxlength="400" autocomplete="off" placeholder="${link ? 'Words it must mention, with commas between them' : 'When the landlord sends a contract, tell me the dates in it'}" value="${esc(e.text)}"><button class="btn pri"${e.reading ? ' disabled' : ''}>${e.reading ? 'Reading it' : 'Use this'}</button></form>`;
    if (link)
      return `${head}<p class="big1">When the web link is called${w?.about ? ` and mentions ${esc(list(w.about.map(a => `“${a}”`)))}` : ', whatever it says'}, ${name} runs “${esc(e.name)}”.</p>${words}${w?.about ? `<div>${btn('every', 'Start it every time instead', 'lnk')}</div>` : ''}<div class="wsec"><h2>${e.list.length ? `${hits || 'None'} of the last ${e.list.length} ${e.list.length === 1 ? 'call' : 'calls'} would have started it` : 'No calls yet to try it on'}</h2><span>Checking uses no AI</span></div>${e.list.map((m, i) => `<div class="em hook${m.hit ? ' hit' : ''}" data-k="m${i}"><div class="av"><em aria-hidden="true">↓</em>${face(e.agentId, 30)}</div><span title="${esc(m.text)}">${esc(m.text)}</span><time>${at(m.at)}</time></div>`).join('')}<div class="ract">${btn('keep', 'Keep this', 'pri')}${btn('leave', 'Cancel', 'lnk')}</div>`;
    return `${head}<p class="big1">When an email arrives${e.accounts.length > 1 ? ` ${slot('account', e.account ? `at ${e.account}` : 'in any inbox', 'Inbox')}` : ''} ${slot('who', who(w), 'Sender')} ${slot('file', w?.file ? 'with a file' : 'with or without a file', 'File')}, ${slot('about', topic(w), 'Subject')}, ${e.id ? `<b>${name}</b> runs “${esc(e.name)}”` : `${S.agents.filter(a => !a.room).length > 1 ? slot('bot', bot(e.agentId).name, 'Bot') : name} ${slot('does', e.does, 'What it does')}`}.</p>
      ${e.fault ? `<p class="wbad" role="alert" data-k="fault">${esc(e.fault)}</p>` : ''}${e.own ? words : ''}
      <div class="wsec" data-k="sec"><h2 role="status">${e.list.length ? `${hits || 'None'} of your last ${e.list.length} ${e.list.length === 1 ? 'email' : 'emails'} would have started it` : 'No emails in the last two weeks to try it on'}</h2><span>Checking uses no AI</span></div>
      <div class="ems" data-k="ems">${e.list.map(m => `<div class="em${m.hit ? ' hit' : ''}" data-k="${esc(m.id)}"><div class="av"><em aria-hidden="true">${esc([...sender(m.from)][0]?.toUpperCase() || '?')}</em>${face(e.agentId, 30)}</div><span title="${esc(m.from)}">${esc(sender(m.from))}</span><span title="${esc(m.subject)}">${m.file ? CLIP : ''}${esc(m.subject)}</span><time>${at(m.at)}</time></div>`).join('')}</div>
      <div class="ract" data-k="end">${e.made ? `<span class="rok" role="status">Started. ${name} begins with the next email that fits.</span>${btn('undo', 'Undo', 'lnk')}${btn('leave', 'Back to Routines', '')}` : `${btn('keep', e.id ? 'Keep this' : 'Start this routine', 'pri', '', e.saving ? ' disabled' : '')}${e.own ? '' : btn('own', 'Say it in your own words', 'lnk')}`}</div>`;
  }
  const redraw = () => window.BrokWatch.redraw();
  const op = async (name, x) => {
    const r = await api(name, x);
    await window.BrokWatch.reload();
    return r;
  };
  async function check() {
    const e = ui.edit;
    if (e.on === 'link') {
      const k = (e.when?.about || []).map(a => a.toLowerCase());
      e.list = e.calls.map(c => ({ ...c, hit: !k.length || k.some(a => c.text.toLowerCase().includes(a)) }));
      return redraw();
    }
    const no = (e.no = (e.no || 0) + 1);
    try {
      const r = await api('routine-try', { when: e.when, account: e.account });
      if (ui.edit !== e || e.no !== no) return;
      Object.assign(e, {
        list: r.list,
        accounts: r.accounts,
        knows: r.knows,
        none: !r.accounts.length,
        fault: '',
      });
    } catch (x) {
      if (ui.edit === e && e.no === no) e.fault = x.message;
    } finally {
      if (ui.edit === e && e.no === no) {
        e.loading = false;
        redraw();
      }
    }
  }
  function edit(r) {
    ui.edit = {
      id: r?.automationId || '',
      name: r?.name || '',
      agentId: r?.agentId || window.BrokWatch.ui.agentId || S.main,
      on: r?.look.on || 'email',
      when: r?.look.when || null,
      account: r?.look.inbox || '',
      calls: r?.look.calls || [],
      does: DOES[0],
      text: '',
      list: [],
      accounts: [],
      loading: r?.look.on !== 'link',
    };
    redraw();
    document.getElementById('page').scrollTop = 0;
    return check();
  }
  const set = p => {
    const e = ui.edit;
    const w = { ...(e.when || {}), ...p };
    for (const k in w) if (w[k] === null || w[k] === false) delete w[k];
    e.when = Object.keys(w).length ? w : null;
    e.made = '';
    redraw();
    return check();
  };
  function choices(k) {
    const e = ui.edit;
    if (k === 'who') {
      const seen = new Map();
      for (const m of e.list) {
        const s = sender(m.from);
        const n = m.from.match(/<([^<>]+)>\s*$/)?.[1] || m.from;
        const o = seen.get(n) || { s, n, c: 0 };
        o.c++;
        seen.set(n, o);
      }
      return [
        ['from anyone', () => set({ from: null, known: null })],
        ...(e.knows ? [['from someone I know', () => set({ from: null, known: true })]] : []),
        ...[...seen.values()]
          .sort((a, b) => b.c - a.c)
          .slice(0, 6)
          .map(o => [
            `from ${o.s}`,
            () => set({ from: [o.n.includes('@') ? o.n : o.s], known: null }),
            o.s === o.n ? '' : o.n,
          ]),
      ];
    }
    if (k === 'file')
      return [
        ['with or without a file', () => set({ file: null })],
        ['with a file', () => set({ file: true })],
      ];
    if (k === 'about') return ABOUT.map(([t, w]) => [t, () => set({ about: w })]);
    if (k === 'does')
      return DOES.map(t => [
        t,
        () => {
          e.does = t;
          e.made = '';
          if (t === DOES[1]) return set({ file: true });
          redraw();
        },
      ]);
    if (k === 'bot')
      return S.agents
        .filter(a => !a.room)
        .map(a => [
          a.name,
          () => {
            e.agentId = a.id;
            e.made = '';
            redraw();
          },
        ]);
    return [
      [
        'in any inbox',
        () => {
          e.account = '';
          redraw();
          return check();
        },
      ],
      ...e.accounts.map(a => [
        `at ${a}`,
        () => {
          e.account = a;
          redraw();
          return check();
        },
      ]),
    ];
  }
  let picks = [];
  const find = id => window.BrokWatch.ui.routines.find(r => r.automationId === id);
  const does = {
    open: v => {
      ui.was = ui.open;
      ui.open = ui.open === v ? '' : v;
      redraw();
      setTimeout(() => {
        if (ui.was && ui.was !== ui.open) {
          ui.was = '';
          redraw();
        }
      }, 320);
    },
    run: async v => {
      ui.busy = v;
      redraw();
      try {
        await op('routine-run', { id: v });
      } finally {
        ui.busy = '';
        redraw();
      }
    },
    now: async v => {
      ui.busy = v;
      redraw();
      try {
        await op('routine-hold', { id: v, do: 'now' });
      } finally {
        ui.busy = '';
        redraw();
      }
    },
    on: v => op('routine-toggle', { id: v, on: !find(v).enabled }).then(redraw),
    skip: v => op('routine-hold', { id: v, do: 'skip' }).then(redraw),
    back: v => op('routine-hold', { id: v, do: 'back' }).then(redraw),
    signed: v => op('routine-hold', { id: v, do: 'signed' }).then(redraw),
    page: v => window.open(v, '_blank', 'noopener'),
    chat: v => openAgent(v),
    desk: v => openTakeover(v),
    sign: async v => {
      const r = find(v);
      ui.start = v;
      redraw();
      setTimeout(() => {
        if (ui.start === v) {
          ui.start = null;
          redraw();
        }
      }, 90_000);
      try {
        await api('app-connect', { id: r.look.hold.app, bots: [r.agentId] });
      } catch (e) {
        ui.start = null;
        redraw();
        throw e;
      }
    },
    mail: async v => {
      await openAgent(S.main);
      const i = document.getElementById('input');
      i.value = v ? `Connect my email ${v} again` : 'Connect my email';
      grow();
      i.focus();
    },
    when: v => edit(find(v)),
    new: () => edit(null),
    leave: () => {
      ui.edit = null;
      redraw();
    },
    own: () => {
      ui.edit.own = true;
      redraw();
      document.querySelector('.rwords input')?.focus();
    },
    every: () => set({ about: null }),
    slot: (v, el) => {
      picks = choices(v);
      popMenu(
        el,
        `<div class="rmenu" role="menu">${picks.map(([t, , d], i) => `<button type="button" role="menuitem" data-ro="pick" data-v="${i}"><span>${esc(t)}</span>${d ? `<small>${esc(d)}</small>` : ''}</button>`).join('')}</div>`,
      );
      ui.slot = v;
      if (el.matches(':focus-visible')) document.querySelector('#menu [data-ro=pick]')?.focus();
    },
    pick: async v => {
      closeMenu();
      await picks[+v][1]();
      document
        .querySelector(`[data-ro=slot][data-v="${ui.slot}"]`)
        ?.focus({ focusVisible: false, preventScroll: true });
    },
    keep: async () => {
      const e = ui.edit;
      if (e.saving) return;
      e.saving = true;
      redraw();
      try {
        if (e.id) {
          await op('routine-when', { id: e.id, when: e.when });
          ui.open = e.id;
          ui.edit = null;
          toast('Kept');
        } else {
          const r = await op('routine-make', {
            agentId: e.agentId,
            when: e.when,
            does: e.does,
            account: e.account,
          });
          e.made = r.id;
          ui.open = r.id;
        }
      } finally {
        e.saving = false;
        redraw();
      }
    },
    undo: async () => {
      const e = ui.edit;
      const id = e.made;
      e.made = '';
      await op('routine-remove', { id });
      redraw();
    },
  };
  document.addEventListener(
    'click',
    e => {
      const t = e.target.closest('[data-ro]');
      if (!t || t.disabled) return;
      if (t.dataset.ro === 'slot') e.stopPropagation();
      Promise.resolve()
        .then(() => does[t.dataset.ro](t.dataset.v, t))
        .catch(er => toast(er.message));
    },
    true,
  );
  document.addEventListener('submit', async e => {
    if (!e.target.matches('[data-ro-form]')) return;
    e.preventDefault();
    const s = ui.edit;
    const t = e.target.querySelector('input').value.trim();
    if (!t || s.reading) return e.target.querySelector('input').focus();
    s.text = t;
    if (s.on === 'link')
      return set({
        about: t
          .split(',')
          .map(x => x.trim())
          .filter(Boolean)
          .slice(0, 12),
      });
    s.reading = true;
    s.fault = '';
    redraw();
    try {
      const r = await api('routine-words', { text: t });
      if (ui.edit !== s) return;
      s.when = r.when;
      if (r.does) s.does = r.does;
      if (r.bot && !s.id) s.agentId = r.bot;
      s.made = '';
      s.own = false;
      s.text = '';
      await check();
    } catch (x) {
      s.fault = x.message;
    } finally {
      s.reading = false;
      if (ui.edit === s) redraw();
    }
  });
  function menuOf(el) {
    const r = find(el.dataset.k?.slice(2));
    if (!r) return null;
    const v = r.automationId;
    return {
      title: r.name,
      items: [
        {
          label: running(r) ? 'Running now' : 'Run now',
          icon: 'play',
          off: running(r),
          run: () => does.run(v),
        },
        {
          label: r.enabled ? 'Pause' : 'Start it',
          icon: r.enabled ? 'pause' : 'play',
          run: () => does.on(v),
        },
        { label: 'Open the chat', icon: 'chat', run: () => openAgent(r.agentId) },
        {
          label: 'Delete routine',
          icon: 'trash',
          risky: true,
          run: async () => {
            await api('routine-remove', { id: v });
            await BrokMore.gone(el);
            toast('Routine deleted');
            await window.BrokWatch.reload();
            redraw();
            BrokMore.back(el);
          },
        },
      ],
    };
  }
  return { row, top, editor, ui, needs, menuOf };
})();
