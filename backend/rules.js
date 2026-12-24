window.BrokRules = (() => {
  const { esc, ICONS } = Kit;
  const st = new Map();
  const watched = new Set();
  const greeted = new Set();
  const HOW = { free: 'without asking me', ask: 'only after asking me', never: 'never' };

  const rule = (who, does, how) => `${who} may ${how === 'never' ? `never ${does}` : `${does} ${HOW[how]}`}.`;
  const btn = (act, words, cls = 'btn', more = '') =>
    `<button type="button" class="${cls}" data-rule="${act}"${more}>${words}</button>`;
  const slot = (k, words, label) =>
    `<button type="button" class="slot" data-rule="turn" data-v="${k}" aria-label="${esc(`${label}: ${words}. Click to change`)}"><span data-k="${esc(words)}">${esc(words)}</span></button>`;
  const now = id => {
    if (!st.has(id)) st.set(id, { open: false, who: 0, what: 0, how: '' });
    return st.get(id);
  };
  const last = r => r.b.message.approval;

  function sentenceHtml(a, name) {
    const o = a.offer;
    const s = now(a.requestId);
    s.how ||= o.how[0];
    const what = o.what[s.what] || o.what[0];
    const who = s.who ? 'Every Bot' : name;
    const W = o.one ? `<b>${esc(name)}</b>` : slot('who', who, 'Who');
    const T = o.what.length > 1 ? slot('what', what.text, 'What') : `<b>${esc(what.text)}</b>`;
    const H = slot('how', HOW[s.how], 'When');
    return `<p class="rks">${W} may ${s.how === 'never' ? `${H} ${T}` : `${T} ${H}`}.</p>`;
  }
  function kept(a, name) {
    return a.rule
      ? `<div class="rkd" data-k="kept"><span role="status">Rule kept. ${esc(rule(a.rule.who, a.rule.does, a.rule.how))}</span>${btn('drop', 'Undo', 'mclk')}</div>`
      : a.ruleGone
        ? `<div class="rkd" data-k="gone"><span role="status">Rule removed. ${esc(name)} asks you again.</span></div>`
        : '';
  }
  function askHtml(r) {
    const a = last(r);
    const name = byId(cur)?.name || 'This Bot';
    const open = !a.status || a.status === 'pending';
    const s = now(a.requestId);
    if (open) watched.add(r.id);
    if (!open && !watched.has(r.id) && !a.rule) return '';
    const done = {
      approved: a.rule ? '' : 'Allowed this once.',
      always: a.rule ? '' : 'Allowed from now on.',
      denied: a.rule ? '' : `Not allowed. ${name} will find another way or ask you.`,
      expired: 'No longer needed.',
    }[a.status];
    const fresh = open && Date.now() - (r.b.timestampMs || 0) < 5000 && !greeted.has(r.id);
    if (fresh) setTimeout(() => greeted.add(r.id), 900);
    const act = (res, words, cls) =>
      `<button type="button" class="${cls}" data-act="approve" data-req="${esc(a.requestId)}" data-res="${res}">${words}</button>`;
    return `<div class="row rkask${open ? '' : ' over'}${fresh ? ' new' : ''}" data-morph="s" data-row="${esc(r.id)}">${face(byId(cur), 's32')}<div class="rkb"><h4 data-k="h">${esc(a.title || 'Can I do this?')}</h4>${a.cardDescription && a.cardDescription !== a.title ? `<p data-k="p">${esc(a.cardDescription)}</p>` : ''}${a.command ? `<code data-k="c" tabindex="0">${esc(a.command)}</code>` : ''}
      ${open ? `<div class="acts" data-k="acts">${act(1, 'Allow', 'btn pri')}${act(2, 'Deny', 'btn')}${a.offer && !a.rule ? btn('open', 'From now on…', 'mclk', ` aria-expanded="${s.open}"`) : ''}</div>` : ''}
      ${open && a.offer && !a.rule ? `<div class="rkf${s.open ? ' open' : ''}" data-k="fold"><div${s.open ? '' : ' inert'}><div class="rki"><p class="rkn">Click the pink words to change them.</p>${sentenceHtml(a, name)}<div class="acts">${btn('keep', 'Keep this rule', 'btn pri')}${btn('open', 'Not now', 'mclk')}</div></div></div></div>` : ''}
      ${done ? `<p class="rkx" data-k="done" role="status">${esc(done)}</p>` : ''}${kept(a, name)}</div></div>`;
  }
  function turn(a, k) {
    const o = a.offer;
    const s = now(a.requestId);
    if (k === 'who') s.who = 1 - s.who;
    if (k === 'how') {
      s.how = o.how[(o.how.indexOf(s.how) + 1) % o.how.length];
      if (o.what[s.what].only && o.what[s.what].only !== s.how) s.what = 0;
    }
    if (k === 'what') {
      s.what = (s.what + 1) % o.what.length;
      const only = o.what[s.what].only;
      if (only && only !== s.how)
        o.how.includes(only) ? (s.how = only) : (s.what = (s.what + 1) % o.what.length);
    }
  }
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-rule]');
    if (!b) return;
    const id = b.closest('[data-row]').dataset.row;
    const r = rows.get(id);
    if (!r) return;
    const a = last(r);
    const s = now(a.requestId);
    const act = b.dataset.rule;
    try {
      if (act === 'open') {
        s.open = !s.open;
        return renderChat();
      }
      if (act === 'turn') {
        const k = b.dataset.v;
        turn(a, k);
        renderChat();
        return document
          .querySelector(`[data-row="${CSS.escape(id)}"] .slot[data-v="${k}"]`)
          ?.focus({ focusVisible: false });
      }
      b.disabled = true;
      try {
        if (act === 'keep')
          await api('rule-keep', { requestId: a.requestId, who: s.who, what: s.what, how: s.how });
        if (act === 'drop') await api('rule-drop', { agentId: cur, entryId: id });
      } finally {
        b.disabled = false;
      }
    } catch (er) {
      toast(er.message);
    }
  });

  const { D, page, draw } = BrokSettings;
  const LEVEL = {
    free: ['Does not ask', '#3fae72'],
    ask: ['Asks you first', '#ffb84d'],
    never: ['Never', '#d9604f'],
  };
  const ORDER = ['free', 'ask', 'never'];
  let gone = null;
  let adding = false;
  let fault = '';
  let born = '';
  const day = t =>
    new Date(t).toDateString() === new Date().toDateString()
      ? 'today'
      : new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
  const used = r =>
    r.uses
      ? `Used ${r.uses === 1 ? 'once' : r.uses === 2 ? 'twice' : `${r.uses.toLocaleString('en-GB')} times`}, last ${day(r.lastAt)}`
      : r.at
        ? `Made ${day(r.at)}, ${r.from === 'words' ? 'in your words' : 'from a request'}`
        : 'Made from “Always allow”';
  const names = l => (l.length > 2 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l.join(' and '));
  const own = r => r.words.replace(/^(Allowed without asking|Ask first): /, '');
  const whole = r => !!r.words && own(r).startsWith(r.does.replace(/…$/, '').slice(0, 60));
  function rowHtml(r) {
    const bots = r.every ? S.agents.filter(a => !a.room) : r.bots.map(byId).filter(Boolean);
    const who = r.every ? 'Every Bot' : names(bots.map(b => b.name));
    const [t, c] = LEVEL[r.level];
    return `<div class="rlw${born === r.id ? ' born' : ''}" data-k="${esc(r.id)}"><span class="fcs">${bots
      .slice(0, 4)
      .map(b => Kit.face(b, S.main, 28))
      .join(
        '',
      )}</span><div class="g"><b>${esc(whole(r) ? own(r) : r.does)}</b><small>${esc(who)}. ${esc(used(r))}</small>${r.words && !whole(r) ? `<small class="own">“${esc(r.words)}”</small>` : ''}</div><button type="button" class="st2" data-do="ruleTurn" data-v="${esc(r.id)}" aria-label="${esc(`${r.does}: ${t}. Click to change`)}"><i style="background:${c}"></i>${t}</button><button type="button" class="rlx" data-do="ruleGone" data-v="${esc(r.id)}" aria-label="Remove the rule: ${esc(r.does)}">${ICONS.close}</button></div>`;
  }
  const take = d => {
    D.rules = d;
    draw();
  };
  page('rules', {
    title: 'Your rules',
    sub: 'What your Bots may do without asking you. Everything else is still checked as usual, and passwords and keys always stay out of reach.',
    needs: ['rules'],
    html: () => {
      const list = D.rules?.rules;
      return `<form class="rlnew" data-k="new" onsubmit="return false"><label class="sr-only" for="ruleNew">Write a rule</label><input id="ruleNew" maxlength="400" autocomplete="off" placeholder="Write a rule, for example: Sage may send me PDFs without asking"${adding ? ' disabled' : ''}><button class="b pri" data-do="ruleAdd"${adding ? ' disabled' : ''}>${adding ? 'Reading it' : 'Add'}</button></form>${fault ? `<p class="badt" role="alert" data-k="fault">${esc(fault)}</p>` : ''}
        ${gone ? `<div class="rlg" data-k="gone"><span role="status">Rule removed. ${esc(gone.level === 'free' ? 'Your Bots ask you again.' : 'It no longer holds them back.')}</span><button type="button" class="lnk" data-do="ruleBack">Undo</button></div>` : ''}
        ${list ? (list.length ? `<div class="rll" data-k="list">${list.map(rowHtml).join('')}</div><p class="dim" data-k="end" style="margin-top:22px">When two rules disagree, the stricter one wins.</p>` : `<p class="dim" data-k="none" style="margin-top:26px;max-width:52ch">No rules yet. Write one above, or press “From now on…” the next time a Bot asks you something.</p>`) : D.rulesErr ? BrokSettings.problem('rules') : ''}`;
    },
    does: {
      ruleAdd: async () => {
        const box = document.getElementById('ruleNew');
        const text = box.value.trim();
        if (!text) return box.focus();
        adding = true;
        fault = '';
        draw();
        try {
          const r = await api('rule-add', { text });
          born = r.id;
          box.value = '';
          setTimeout(() => {
            born = '';
          }, 1800);
          D.rules = r;
        } catch (e) {
          fault = e.message;
        } finally {
          adding = false;
          draw();
          setTimeout(() => document.getElementById('ruleNew')?.focus(), 60);
        }
      },
      ruleTurn: async id => {
        const r = D.rules.rules.find(x => x.id === id);
        fault = '';
        let level = ORDER[(ORDER.indexOf(r.level) + 1) % 3];
        try {
          take(await api('rule-set', { id, level }));
        } catch (e) {
          if (level !== 'free') throw e;
          take(await api('rule-set', { id, level: 'ask' }));
          toast(e.message);
        }
      },
      ruleGone: async id => {
        const r = D.rules.rules.find(x => x.id === id);
        D.rules = await api('rule-remove', { id });
        gone = r;
        draw();
      },
      ruleBack: async () => {
        const id = gone.id;
        D.rules = await api('rule-back', { id });
        gone = null;
        draw();
      },
    },
    leave: () => {
      gone = null;
      fault = '';
    },
  });
  return {
    askHtml,
    settled: r => watched.has(r.id) || !!last(r).rule,
    news: () => {
      if (D.rules && document.querySelector('.rll,.rlnew')) BrokSettings.load('rules');
    },
  };
})();
