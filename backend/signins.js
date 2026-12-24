window.BrokSignins = (() => {
  const { esc, fold, button } = Kit;
  const ST = BrokSettings;
  const ui = { open: false, bad: '', busy: false, sure: '', pass: '', was: null, fresh: '' };
  const chat = {};
  const icons = {};
  const D = () => ST.D.signins;
  const take = v => {
    if (ui.was) ui.fresh = v.logins.find(l => !ui.was.has(l.id))?.id || ui.fresh;
    ui.was = new Set(v.logins.map(l => l.id));
    ST.D.signins = v;
    ST.draw();
  };
  const op = async (name, body = {}) => take(await api(name, body));
  const news = () => {
    if (ST.at('logins'))
      api('signins')
        .then(take)
        .catch(() => {});
  };
  const GLOBE =
    '<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3.500 6 3.500 9s-.5 6-3.500 9c-3-3-3.500-6-3.500-9S9 6 12 3z"/></svg>';

  const ART = {
    github: [
      '#f5f5f5',
      'M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12',
    ],
    airbnb: [
      '#ff5a5f',
      'M12.001 18.275c-1.353-1.697-2.148-3.184-2.413-4.457-.263-1.027-.16-1.848.291-2.465.477-.71 1.188-1.056 2.121-1.056s1.643.345 2.12 1.063c.446.61.558 1.432.286 2.465-.291 1.298-1.085 2.785-2.412 4.458zm9.601 1.14c-.185 1.246-1.034 2.28-2.2 2.783-2.253.98-4.483-.583-6.392-2.704 3.157-3.951 3.74-7.028 2.385-9.018-.795-1.14-1.933-1.695-3.394-1.695-2.944 0-4.563 2.49-3.927 5.382.37 1.565 1.352 3.343 2.917 5.332-.98 1.085-1.91 1.856-2.732 2.333-.636.344-1.245.558-1.828.609-2.679.399-4.778-2.2-3.825-4.88.132-.345.395-.98.845-1.961l.025-.053c1.464-3.178 3.242-6.79 5.285-10.795l.053-.132.58-1.116c.45-.822.635-1.19 1.351-1.643.346-.21.77-.315 1.246-.315.954 0 1.698.558 2.016 1.007.158.239.345.557.582.953l.558 1.089.08.159c2.041 4.004 3.821 7.608 5.279 10.794l.026.025.533 1.22.318.764c.243.613.294 1.222.213 1.858zm1.22-2.39c-.186-.583-.505-1.271-.9-2.094v-.03c-1.889-4.006-3.642-7.608-5.307-10.844l-.111-.163C15.317 1.461 14.468 0 12.001 0c-2.44 0-3.476 1.695-4.535 3.898l-.081.16c-1.669 3.236-3.421 6.843-5.303 10.847v.053l-.559 1.22c-.21.504-.317.768-.345.847C-.172 20.74 2.611 24 5.98 24c.027 0 .132 0 .265-.027h.372c1.75-.213 3.554-1.325 5.384-3.317 1.829 1.989 3.635 3.104 5.382 3.317h.372c.133.027.239.027.265.027 3.37.003 6.152-3.261 4.802-6.975z',
    ],
    paypal: [
      '#5b9dff',
      'M15.607 4.653H8.941L6.645 19.251H1.82L4.862 0h7.995c3.754 0 6.375 2.294 6.473 5.513-.648-.478-2.105-.86-3.722-.86m6.57 5.546c0 3.41-3.01 6.853-6.958 6.853h-2.493L11.595 24H6.74l1.845-11.538h3.592c4.208 0 7.346-3.634 7.153-6.949a5.24 5.24 0 0 1 2.848 4.686M9.653 5.546h6.408c.907 0 1.942.222 2.363.541-.195 2.741-2.655 5.483-6.441 5.483H8.714Z',
    ],
    spotify: [
      '#1ed760',
      'M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z',
    ],
  };
  function mark(name) {
    const id = String(name)
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');
    if (ART[id])
      return `<svg width="26" height="26" viewBox="0 0 24 24" fill="${ART[id][0]}" aria-hidden="true"><path d="${ART[id][1]}"/></svg>`;
    if (window.AppLogos[id]) return BrokApps.logo(id, name, 26);
    if (icons[name] === undefined) {
      icons[name] = false;
      const i = new Image();
      i.onload = () => {
        icons[name] = true;
        if (ST.at('logins')) ST.draw();
      };
      i.src = `/brok/day/icon?k=${encodeURIComponent(name)}`;
    }
    return icons[name]
      ? `<img src="/brok/day/icon?k=${encodeURIComponent(name)}" alt="" width="26" height="26">`
      : GLOBE;
  }
  function rowHtml(l, i) {
    const sure = ui.sure === l.id;
    const pass = ui.pass === l.id;
    return `<div class="sgr${ui.fresh === l.id ? ' fly' : ''}" style="--i:${Math.min(i, 10)}" data-k="${esc(l.id)}"><span class="sgl">${mark(l.name)}</span><div class="sgn"><b title="${esc(l.site)}">${esc(l.name)}</b><small title="${esc(l.user)}">${esc(l.user)}</small></div>
      ${
        sure
          ? `<div class="apb" data-k="sure">${button('sgKeep', 'Keep it')}${button('sgPass', 'New password', { v: l.id })}${button('sgDrop', 'Remove', { v: l.id, cls: 'red', label: `Remove the login for ${l.name}` })}</div>`
          : pass
            ? `<form class="apb sgp" data-k="pass" data-sgpass="${esc(l.id)}"><input class="fld" type="password" aria-label="New password for ${esc(l.name)}" placeholder="New password" autocomplete="new-password">${button('sgPassGo', 'Save', { v: l.id, cls: 'pri' })}${button('sgKeep', 'Cancel')}</form>`
            : `<div class="apf" data-k="who" role="group" aria-label="Who may use the login for ${esc(l.name)}">${BrokApps.faces(l.bots, `the ${l.name} login`, { tag: 'data-do="sgBot"', val: b => `${l.id}|${b}`, wide: true })}</div><button type="button" class="sgm" data-k="m" data-do="sgAsk" data-v="${esc(l.id)}" aria-pressed="${l.ask}" aria-label="${l.ask ? 'Asks you first' : 'Signs in by itself'}. Change it for ${esc(l.name)}"><span data-k="${l.ask}">${l.ask ? 'Asks you first' : 'Signs in by itself'}</span></button><button type="button" class="sgx" data-k="x" data-do="sgSure" data-v="${esc(l.id)}" aria-label="More for ${esc(l.name)}"><svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg></button>`
      }</div>`;
  }
  const form = () =>
    `<form class="sgadd" data-sgadd><label>Website<input class="fld" id="sgsite" placeholder="example.com" autocomplete="off" spellcheck="false" autocapitalize="off" data-in="keep" value="${ST.draft('sgsite')}"></label><label>Name or email<input class="fld" id="sguser" placeholder="you@example.com" autocomplete="off" spellcheck="false" data-in="keep" value="${ST.draft('sguser')}"></label><label>Password<input class="fld" id="sgpw" type="password" autocomplete="new-password"></label>${button('sgSave', ui.busy ? 'Saving…' : 'Save', { cls: 'pri', off: ui.busy })}</form>${ui.bad ? `<p class="badt" role="alert">${esc(ui.bad)}</p>` : ''}`;
  function html() {
    const S0 = D();
    if (!S0) return ST.problem('signins') || '<p class="dim" style="margin-top:18px">Looking…</p>';
    return `<div class="apx sgx0"><div class="aph"><h3>Your logins</h3>${button('sgOpen', ui.open ? 'Close' : 'Add a login', { more: ` aria-expanded="${ui.open}"` })}</div>${fold(ui.open, form(), 'add')}
      ${S0.logins.length ? S0.logins.map(rowHtml).join('') : '<p class="apnone" data-k="none">Nothing here yet. Add a login, or wait until a Bot needs one: it asks you in its chat, and the login lands here.</p>'}
      ${S0.logins.length ? '<p class="sgnote" data-k="note">Click a face to let that Bot use a login. Brok types it only on the website it belongs to, so a copied page gets nothing.</p>' : ''}</div>`;
  }
  async function save() {
    const v = id => document.getElementById(id).value;
    ui.bad = '';
    ui.busy = true;
    ST.draw();
    try {
      await op('signin-add', { site: v('sgsite'), user: v('sguser'), pass: v('sgpw') });
      for (const k of ['sgsite', 'sguser', 'sgpw']) {
        delete ST.st.drafts[k];
        document.getElementById(k).value = '';
      }
      ui.open = false;
    } catch (e) {
      ui.bad = e.message;
    } finally {
      ui.busy = false;
      ST.draw();
    }
  }
  const newPass = async id => {
    await op('signin-pass', { id, pass: document.querySelector('.sgp input').value });
    ui.pass = '';
    ST.draw();
    toast('The new password is saved.');
  };
  ST.page('logins', {
    title: 'Logins',
    sub: 'Your Bots can sign in with these. Brok types them, so a Bot is never given a password.',
    needs: ['signins'],
    html,
    enter: () => {
      ui.was = null;
      ui.fresh = '';
    },
    leave: () => {
      Object.assign(ui, { sure: '', pass: '', bad: '', open: false });
      delete ST.st.drafts.sgpw;
    },
    does: {
      sgOpen: () => {
        ui.open = !ui.open;
        ui.bad = '';
        ST.draw();
        if (ui.open) setTimeout(() => document.getElementById('sgsite')?.focus(), 60);
      },
      sgSave: save,
      sgSure: id => {
        ui.sure = id;
        ST.draw();
      },
      sgKeep: () => {
        ui.sure = ui.pass = '';
        ST.draw();
      },
      sgPass: id => {
        ui.sure = '';
        ui.pass = id;
        ST.draw();
        requestAnimationFrame(() => document.querySelector('.sgp input')?.focus());
      },
      sgPassGo: newPass,
      sgDrop: async id => {
        ui.sure = '';
        await op('signin-remove', { id });
      },
      sgAsk: async id => {
        const l = D().logins.find(x => x.id === id);
        l.ask = !l.ask;
        ST.draw();
        await op('signin-ask', { id, ask: l.ask });
      },
      sgBot: async v => {
        const [id, b] = v.split('|');
        const l = D().logins.find(x => x.id === id);
        l.bots = l.bots.includes(b) ? l.bots.filter(x => x !== b) : [...l.bots, b];
        ST.draw();
        BrokApps.hop(`.apx [data-v="${CSS.escape(v)}"] .face`);
        await op('signin-bots', { id, bots: l.bots });
      },
    },
  });
  document.addEventListener('submit', e => {
    const p = e.target.closest('[data-sgpass]');
    const c = e.target.closest('[data-lgform]');
    if (e.target.closest('[data-sgadd]')) {
      e.preventDefault();
      save();
    } else if (p) {
      e.preventDefault();
      newPass(p.dataset.sgpass).catch(er => toast(er.message));
    } else if (c) {
      e.preventDefault();
      send(c.closest('[data-row]').dataset.row, 'go');
    }
  });

  const ago = l =>
    l.used
      ? 'Used here before'
      : `Saved ${new Date(l.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}`;
  function askHtml(r) {
    const a = r.b.message.ask;
    const me = byId(cur);
    const n = esc(me?.name || 'the Bot');
    const st = a.status;
    const c = (chat[r.id] ??= {});
    const site = esc(a.name);
    const typing = st === 'typing';
    const own = c.form || !a.options.length;
    const pick = a.options.some(o => o.id === c.pick)
      ? c.pick
      : a.options.some(o => o.id === a.pick)
        ? a.pick
        : a.options[0]?.id;
    const btn = (act, words, cls = '') =>
      `<button type="button" class="btn ${cls}" data-lg="${act}">${words}</button>`;
    const h = {
      ask: `May I sign in at ${site}?`,
      typing: `Signing in at ${site}`,
      in: `Signed in at ${site}`,
      code: `${site} wants a code`,
      no: 'I will leave it',
      gone: `${n} asked to sign in at ${site}`,
    }[st];
    const p = {
      ask: esc(a.why),
      typing: 'Brok is typing it now',
      in: a.auto
        ? `As ${esc(a.user)}. You let ${n} do this without asking.`
        : a.always
          ? `From now on ${n} signs in here without asking. You can change that in Settings, Logins.`
          : `Just this once. ${n} asks again next time.`,
      code: `The login worked. Type the code on ${n}’s computer.`,
      no: '',
      gone: 'No longer needed.',
    }[st];
    const shot =
      a.shot && ['ask', 'typing', 'in', 'code'].includes(st)
        ? `<figure data-k="s-${esc(a.shot)}" class="lgs"><figcaption>${esc(a.host)}</figcaption><img src="/brok/app/file?path=${encodeURIComponent(a.shot)}" alt="The page on ${n}’s computer"></figure>`
        : '';
    const fields = `<form class="lgf" data-k="form" data-lgform><label>Name or email<input class="fld" data-lgu autocomplete="off" spellcheck="false" placeholder="you@example.com"></label><label>Password<input class="fld" type="password" data-lgp autocomplete="new-password"></label><button type="submit" hidden></button></form>`;
    const list = `<div class="lgl" data-k="list" role="radiogroup" aria-label="Which login">${a.options.map(o => `<button type="button" role="radio" aria-checked="${o.id === pick}" tabindex="${o.id === pick ? 0 : -1}" class="${o.id === pick ? 'on' : ''}" data-k="${esc(o.id)}" data-lg="pick" data-v="${esc(o.id)}"><i></i><span><b>${esc(o.user)}</b><small>${ago(o)}</small></span></button>`).join('')}</div>`;
    return `<div class="row apa lgc ${st}" data-morph="s" data-row="${esc(r.id)}"><section>${face(me, 's32')}<div class="apt"><h4 data-k="h-${st}" role="status">${h}</h4>${p ? `<p data-k="p-${st}" class="${typing ? 'shim' : ''}">${p}</p>` : ''}${a.fault && st === 'ask' ? `<p class="warn" role="alert" data-k="bad">${esc(a.fault)}</p>` : ''}${shot}
      ${st === 'ask' ? `${own ? fields : list}<div class="apb" data-k="b">${btn('go', own ? 'Save and sign in' : 'Sign in for me', 'pri')}${btn('always', `Always for ${n}`)}${a.options.length ? btn('form', own ? 'Use a saved login' : 'Another login', 'ghost') : ''}${btn('no', 'Not now', 'ghost')}</div><p class="lgn" data-k="n">Brok types the password straight into the page and only on ${esc(a.site)}. ${n} is not given it.</p>` : ''}</div></section></div>`;
  }
  async function send(id, act) {
    const el = document.querySelector(`[data-row="${CSS.escape(id)}"]`);
    const a = rows.get(id).b.message.ask;
    const c = (chat[id] ??= {});
    const own = c.form || !a.options.length;
    const body = {
      id,
      act,
      pick: a.options.some(o => o.id === c.pick)
        ? c.pick
        : a.options.some(o => o.id === a.pick)
          ? a.pick
          : a.options[0]?.id,
    };
    if (own && act !== 'no') {
      const u = el.querySelector('[data-lgu]');
      const p = el.querySelector('[data-lgp]');
      if (!u.value.trim() || !p.value) {
        (u.value.trim() ? p : u).focus();
        return toast(u.value.trim() ? 'Enter the password.' : 'Enter the name or email you sign in with.');
      }
      Object.assign(body, { user: u.value, pass: p.value });
    }
    try {
      await api('signin-reply', body);
      if (own) {
        const p = el.querySelector('[data-lgp]');
        if (p) p.value = '';
        c.form = false;
      }
    } catch (e) {
      toast(e.message);
    }
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-lg]');
    if (!b) return;
    const id = b.closest('[data-row]').dataset.row;
    const c = (chat[id] ??= {});
    const act = b.dataset.lg;
    if (act === 'pick') {
      c.pick = b.dataset.v;
      return schedule();
    }
    if (act === 'form') {
      c.form = !c.form;
      schedule();
      return requestAnimationFrame(() =>
        setTimeout(() => document.querySelector(`[data-row="${CSS.escape(id)}"] [data-lgu]`)?.focus(), 30),
      );
    }
    send(id, act);
  });
  document.addEventListener('keydown', e => {
    const b = e.target.closest?.('.lgl [role=radio]');
    if (!b || !/^Arrow(Up|Down|Left|Right)$/.test(e.key)) return;
    e.preventDefault();
    const all = [...b.parentElement.children];
    const to = all[(all.indexOf(b) + (/Up|Left/.test(e.key) ? -1 : 1) + all.length) % all.length];
    to.focus();
    to.click();
  });
  return { news, askHtml };
})();
