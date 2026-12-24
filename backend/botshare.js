window.BrokShare = (() => {
  const { esc, paint } = Kit;
  const KINDS = [
    ['', 'All'],
    ['work', 'Work'],
    ['home', 'Home'],
  ];
  const mac = /Mac/.test(navigator.platform);
  const NUM = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
  const many = (n, w) => `${NUM[n] || n} ${w}${n === 1 ? '' : 's'}`;
  const ic = d =>
    `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const OWN = {
    mail: ic('<path d="M4 6h16v12H4zM4 7l8 6 8-6"/>'),
    calendar: ic('<path d="M5 6h14v14H5zM5 10h14M9 3v4M15 3v4"/>'),
  };
  let V = null;
  let list = null;
  const b = (v, t, cls = 'btn', x = '', more = '') =>
    `<button type="button" class="${cls}" data-bs="${v}" data-v="${esc(x)}"${more}>${t}</button>`;
  const big = (x, k) =>
    `<span class="face bsf" data-fk="bs${esc(k)}" data-k="f${esc(k)}">${blob({ id: 'bs' + k, shape: x.shape, color: x.color }, 'bs' + k)}</span>`;
  const small = (x, k) =>
    `<span class="face" data-fk="bl${esc(k)}">${blob({ id: 'bl' + k, shape: x.shape, color: x.color }, 'bl' + k)}</span>`;
  const alive = me => V === me && me.root.isConnected;
  function draw() {
    if (V?.root.isConnected)
      paint(V.root, V.kind === 'ready' ? readyHtml() : V.kind === 'share' ? shareHtml() : gotHtml());
  }
  function mount(kind, x) {
    showPage();
    view = kind === 'ready' ? 'ready' : 'share';
    renderTop();
    const p = $('page');
    p.innerHTML = '<div class="bs"></div>';
    p.scrollTop = 0;
    V = { kind, root: p.firstChild, ...x };
    draw();
    enter(p);
    return V;
  }

  function readyHtml() {
    if (!list) return '<div class="ph">Ready made Bots</div>';
    const r = list.find(x => x.id === V.at);
    const here = V.added[r.id] || (r.have && byId(r.have) ? r.have : '');
    return `<div class="ph">Ready made Bots</div><div class="psub">Add one, change its name and face, and tell it what to do differently.</div>
      <div class="bsk" role="group" aria-label="Kind">${KINDS.map(([k, t]) => b('kind', t, V.of === k ? 'on' : '', k, ` aria-pressed="${V.of === k}"`)).join('')}${b('pick', 'Open a Bot file…', 'end')}</div>
      <div class="bsg"><div class="bsl">${list
        .filter(x => !V.of || x.kind === V.of)
        .map(
          x =>
            `<button type="button" data-k="${x.id}" class="${x.id === r.id ? 'on' : ''}" aria-pressed="${x.id === r.id}" data-bs="at" data-v="${x.id}">${small(x, x.id)}<span><b>${esc(x.name)}</b><small>${esc(x.purpose)}</small></span></button>`,
        )
        .join('')}</div>
      <aside class="bsw" aria-live="polite"><div data-k="w${r.id}">${big(r, r.id)}<h2>${esc(r.name)}</h2><p>${esc(r.what)}</p><dl><dt>First, it will</dt><dd>${esc(r.first)}</dd><dt>Works with</dt><dd class="bsa">${r.apps.map(a => `<span>${OWN[a.icon] || BrokApps.logo(a.icon, a.name, 15)}${esc(a.name)}</span>`).join('')}</dd></dl></div>
        <div class="bsb" data-k="acts">${here ? b('hello', `Say hello to ${esc(r.name)}`, 'btn pri', here) + (V.added[r.id] ? b('undo', 'Undo', 'mclk', r.id) : '') : b('add', V.busy ? 'Adding' : `Add ${esc(r.name)}`, 'btn pri', r.id, V.busy ? ' disabled' : '')}</div>
        <p class="bsn">${here ? `${esc(byId(here)?.name || r.name)} is on your team.${r.routines ? ' Its routine is paused until you start it.' : ''}` : r.routines ? 'Its routine arrives paused, so it does nothing before you say so.' : 'It does nothing before you ask.'}</p></aside></div>`;
  }
  async function ready() {
    const me = mount('ready', { at: 'prep', of: '', added: {} });
    try {
      list = (await api('ready')).list;
    } catch (e) {
      return toast(e.message);
    }
    if (alive(me)) draw();
  }

  const LINE = (t, n, right = '', cls = '') =>
    `<div class="bsr ${cls}"><div><b>${t}</b>${n ? `<small>${n}</small>` : ''}</div>${right}</div>`;
  const sw = (k, on, label) =>
    `<button type="button" class="tg${on ? ' on' : ''}" role="switch" aria-checked="${on}" aria-label="${esc(label)}" data-bs="flip" data-v="${k}"></button>`;
  const names = l => (l.length > 5 ? `${l.slice(0, 4).join(', ')} and ${l.length - 4} more` : l.join(', '));
  const body = f =>
    `<div class="bsread">${f.purpose ? `<h3>What it is for</h3><p>${esc(f.purpose)}</p>` : ''}${f.instructions ? `<h3>Instructions</h3><pre>${esc(f.instructions)}</pre>` : ''}${f.skills.map((s, i) => `<details${f.skills.length < 3 ? ' open' : ''}><summary>Skill: ${esc(s.name)}</summary>${s.description ? `<p>${esc(s.description)}</p>` : ''}<pre>${esc(s.content)}</pre></details>`).join('')}${f.routines.map(r => `<details><summary>Routine: ${esc(r.name)}</summary><pre>${esc(r.prompt)}</pre></details>`).join('')}</div>`;
  const pkg = (x, k, shut) =>
    `<div class="bsp${shut ? ' shut' : ''}">${big(x, k)}<h2>${esc(x.name)}</h2><p>${esc(x.purpose || '')}</p></div>`;
  function shareHtml() {
    const a = byId(V.id);
    const d = V.d;
    if (!a) return '<p>That Bot is not there any more.</p>';
    const look = { ...BrokFaces.lookOf(a, S.main), name: a.name, purpose: a.purpose };
    if (V.step === 'friend')
      return `<div data-k="fr"><div class="ph">A friend sent you a Bot</div><div class="psub">This is what they see when they open the file.</div><div class="bss">${pkg({ ...look, ...V.file, shape: look.shape, color: look.color }, 'sh')}<section>${comes(V.file)}<div class="bsb">${b('step', 'Back to sharing', 'btn', V.saved ? 'saved' : '')}</div></section></div></div>`;
    if (V.step === 'read')
      return `<div data-k="rd"><div class="ph">What is in the file</div><div class="psub">Every word your friend gets.</div>${body(V.file)}<div class="bsb">${b('step', 'Back to sharing', 'btn', V.saved ? 'saved' : '')}</div></div>`;
    const top = `<div class="ph">Share ${esc(a.name)}</div><div class="psub">One file your friend can open in their own Brok.</div>`;
    if (V.step === 'saved')
      return `<div data-k="sv">${top}<div class="bss">${pkg(look, 'sh', true)}<section><h2 role="status">${esc(V.saved.name)} is in your Downloads</h2><p class="bst">Send it any way you like. Your friend opens it with Brok, or drops it on the window.</p><div class="bsb">${b('finder', mac ? 'Show in Finder' : 'Show the file', 'btn pri')}${b('friend', 'See what your friend gets')}${b('step', 'Back', 'mclk')}</div></section></div></div>`;
    const out = d?.found.filter(f => !V.keep.has(f.id)).length;
    return `<div data-k="mk">${top}<div class="bss">${pkg(look, 'sh')}<section>
      <h3>Goes along</h3>${LINE('What it is for, and its face', 'Always part of the file')}${
        !d
          ? `<p class="bsn" role="status">Looking for private things in it…</p>`
          : `${d.skills.length ? LINE(many(d.skills.length, 'skill'), esc(names(d.skills)) + (d.extras ? `. ${d.extras === 1 ? 'One has' : `${many(d.extras, 'skill').split(' ')[0]} have`} extra files, which stay here` : ''), sw('skills', V.skills, 'Send its skills along')) : ''}${d.routines.length ? LINE(many(d.routines.length, 'routine'), 'They arrive paused', sw('routines', V.routines, 'Send its routines along')) : ''}
      <h3>Private things Brok found</h3>${d.found.map(f => `<div class="bsr" data-k="p${f.id}"><div><b>In ${esc(f.where)}${f.more ? `, and ${f.more} more ${f.more === 1 ? 'time' : 'times'}` : ''}</b><span class="bsq${V.keep.has(f.id) ? ' kept' : ''}">${esc(f.before)}<del>${esc(f.hit)}</del>${esc(f.after)}</span></div>${f.kind === 'key' || f.kind === 'path' ? '<small>Always taken out</small>' : b('keep', V.keep.has(f.id) ? 'Take it out' : 'Keep it', 'mclk', f.id, ` aria-label="${V.keep.has(f.id) ? 'Take out' : 'Keep'} ${esc(f.hit)}"`)}</div>`).join('') || `<p class="bst">${d.checked ? 'Nothing private in it.' : 'No addresses, numbers or keys in it.'}</p>`}
      ${d.checked ? '' : '<p class="bswarn">Brok could not check all of it for names this time. Read the file before you send it.</p>'}`
      }
      <p class="bst">Chats, memories, logins and keys never leave ${mac ? 'your Mac' : 'this computer'}.${d && out ? ` ${many(out, 'private thing')} ${out === 1 ? 'is' : 'are'} taken out.` : ''}</p>
      <div class="bsb">${b('save', V.busy ? 'Saving' : 'Save the file', 'btn pri', '', d && !V.busy ? '' : ' disabled')}${b('read', 'Read the whole file first', 'btn', '', d ? '' : ' disabled')}${b('friend', 'See what your friend gets', 'mclk', '', d ? '' : ' disabled')}</div></section></div></div>`;
  }
  const comes = f =>
    `<h3>Comes with</h3>${LINE(many(f.skills.length, 'skill'), f.skills.length ? `Read them before you add ${esc(f.name)}` : '', f.skills.length || f.instructions ? b('look', V.open ? 'Close' : 'Read', 'mclk', '', ` aria-expanded="${!!V.open}"`) : '')}<div class="bsfold${V.open ? ' open' : ''}"><div${V.open ? '' : ' inert'}>${body(f)}</div></div>${LINE(many(f.routines.length, 'routine') + (f.routines.length ? ', paused' : ''), f.routines.length ? 'Nothing runs until you start it' : '')}${LINE('Asks before it acts', 'A Bot from someone else has no logins and no rules of its own')}`;
  async function share(id) {
    const a = byId(id);
    if (!a || a.room) return;
    const me = mount('share', { id, skills: true, routines: true, keep: new Set(), step: '', d: null });
    try {
      me.d = await api('bot-share', { id });
      if (alive(me)) draw();
    } catch (e) {
      toast(e.message);
    }
  }
  const ask = () => ({
    id: V.id,
    skills: V.skills,
    routines: V.routines,
    keep: [...V.keep],
    ...(({ shape, color }) => ({ shape, color }))(BrokFaces.lookOf(byId(V.id), S.main)),
  });
  async function step(s) {
    const me = V;
    const { file } = await api('bot-file', ask());
    if (!alive(me)) return;
    me.file = file;
    me.open = false;
    me.step = s;
    draw();
    $('page').scrollTop = 0;
  }

  function gotHtml() {
    const f = V.bot;
    return `<div class="ph">A friend sent you a Bot</div><div class="psub">Have a look before you add it.</div><div class="bss">${pkg(f, 'got')}<section>${f.odd.length ? `<div class="bswarn" role="alert"><b>Part of this Bot tries to get around the rules</b><p>In ${esc(f.odd[0].where)}: “${esc(f.odd[0].hit)}”</p><p>Only add it if you trust the person who made it.</p></div>` : ''}${comes(f)}
      <div class="bsb">${b('take', V.busy ? 'Adding' : V.as.length > 24 ? 'Add to my team' : `Add ${esc(V.as)} to my team`, f.odd.length ? 'btn' : 'btn pri', '', V.busy ? ' disabled' : '')}${b('home', 'Not now', 'mclk')}</div>${V.as !== f.name ? `<p class="bsn">You already have a ${esc(f.name)}, so this one is called ${esc(V.as)}.</p>` : ''}</section></div>`;
  }
  async function openText(text) {
    try {
      closeModal();
      const r = await api('bot-open', { text });
      mount('got', r);
    } catch (e) {
      toast(e.message);
    }
  }
  const isFile = f => /\.brokbot$/i.test(f?.name || '');
  async function openFile(f) {
    if (f.size > 2e6) return toast('This file is too big for a Bot file');
    await openText(await f.text());
  }
  const pick = () => {
    const i = Object.assign(document.createElement('input'), { type: 'file', accept: '.brokbot' });
    i.onchange = () => i.files[0] && openFile(i.files[0]);
    i.click();
  };

  const busy = async f => {
    const me = V;
    if (me.busy) return;
    me.busy = true;
    draw();
    try {
      await f(me);
    } finally {
      me.busy = false;
      if (alive(me)) draw();
    }
  };
  const does = {
    kind: v => {
      V.of = v;
      const l = list.filter(x => !v || x.kind === v);
      if (!l.some(x => x.id === V.at)) V.at = l[0].id;
      draw();
    },
    at: v => {
      V.at = v;
      draw();
      if ($('page').clientWidth < 760)
        V.root
          .querySelector('.bsw')
          .scrollIntoView({ block: 'nearest', behavior: Kit.calm() ? 'instant' : 'smooth' });
    },
    pick,
    add: v =>
      busy(async me => {
        const { id } = await api('ready-add', { id: v });
        await refresh();
        me.added[v] = id;
      }),
    undo: async v => {
      await api('ready-undo', { id: V.added[v] });
      delete V.added[v];
      const r = list.find(x => x.id === v);
      r.have = '';
      await refresh();
      draw();
    },
    hello: async v => {
      await openAgent(v);
      await api('ready-hello', { id: v });
    },
    flip: v => {
      V[v] = !V[v];
      draw();
    },
    keep: v => {
      V.keep.has(v) ? V.keep.delete(v) : V.keep.add(v);
      draw();
    },
    save: () =>
      busy(async me => {
        me.saved = await api('bot-save', ask());
        me.step = 'saved';
      }),
    read: () => step('read'),
    friend: () => step('friend'),
    step: v => {
      V.step = v;
      draw();
      $('page').scrollTop = 0;
    },
    finder: () => api('reveal', { path: V.saved.path }),
    look: () => {
      V.open = !V.open;
      draw();
    },
    take: () =>
      busy(async me => {
        const { id } = await api('bot-add', { key: me.key });
        await refresh();
        await openAgent(id);
        await api('ready-hello', { id });
      }),
    home: () => openAgent(S.main),
  };
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-bs]');
    if (!t || t.disabled || !V) return;
    Promise.resolve()
      .then(() => does[t.dataset.bs](t.dataset.v))
      .catch(er => toast(er.message));
  });
  return { ready, share, openText, openFile, isFile };
})();
