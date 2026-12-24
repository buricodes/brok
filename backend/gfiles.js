window.BrokGoogle = (() => {
  const { esc, button } = Kit;
  const ST = BrokSettings;
  const ui = { busy: '', sure: '', own: false, was: null, fresh: new Set() };
  const more = new Set();
  const ART = {
    sheet: [
      '#34a853',
      'M11.318 12.545H7.91v-1.909h3.41v1.91zM14.728 0v6h6l-6-6zm1.363 10.636h-3.41v1.91h3.41v-1.91zm0 3.273h-3.41v1.91h3.41v-1.91zM20.727 6.5v15.864c0 .904-.732 1.636-1.636 1.636H4.909a1.636 1.636 0 0 1-1.636-1.636V1.636C3.273.732 4.005 0 4.909 0h9.318v6.5h6.5zm-3.273 2.773H6.545v7.909h10.91v-7.91zm-6.136 4.636H7.91v1.91h3.41v-1.91z',
    ],
    doc: [
      '#4f8ff7',
      'M14.727 6.727H14V0H4.91c-.905 0-1.637.732-1.637 1.636v20.728c0 .904.732 1.636 1.636 1.636h14.182c.904 0 1.636-.732 1.636-1.636V6.727h-6zm-.545 10.455H7.09v-1.364h7.09v1.364zm2.727-3.273H7.091v-1.364h9.818v1.364zm0-3.273H7.091V9.273h9.818v1.363zM14.727 6h6l-6-6v6z',
    ],
    slides: [
      '#f9ab00',
      'M16.09 15.273H7.91v-4.637h8.18v4.637zm1.728-8.523h2.91v15.614c0 .904-.733 1.636-1.637 1.636H4.909a1.636 1.636 0 0 1-1.636-1.636V1.636C3.273.732 4.005 0 4.909 0h9.068v6.75h3.841zm-.363 2.523H6.545v7.363h10.91V9.273zm-2.728-5.979V6h6.001l-6-6v3.294z',
    ],
  };
  const icon = (kind, z = 24) =>
    `<svg width="${z}" height="${z}" viewBox="0 0 24 24" fill="${ART[kind][0]}" aria-hidden="true"><path d="${ART[kind][1]}"/></svg>`;
  const WORD = { sheet: 'Sheet', doc: 'Document', slides: 'Slides' };
  const MODE = [
    ['ask', 'Asks first'],
    ['free', 'Changes it freely'],
    ['read', 'Only reads'],
  ];
  const D = () => ST.D.gfiles;
  const take = v => {
    if (ui.was) for (const f of v.files) if (!ui.was.has(f.id)) ui.fresh.add(f.id);
    ui.was = new Set(v.files.map(f => f.id));
    ST.D.gfiles = v;
    ST.draw();
  };
  const op = async (name, body = {}) => take(await api(name, body));
  const news = () => {
    if (ST.at('google'))
      api('gfiles')
        .then(take)
        .catch(() => {});
  };
  function when(t) {
    if (!t) return '';
    const a = new Date(t);
    const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 864e5);
    return days <= 0
      ? `today at ${a.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`
      : days === 1
        ? 'yesterday'
        : days < 7
          ? `on ${a.toLocaleDateString('en-GB', { weekday: 'long' })}`
          : `on ${a.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}`;
  }
  const about = f =>
    f.gone
      ? 'Brok cannot open this any more. Pick it again.'
      : `${WORD[f.kind]}, ${f.changedAt ? `${f.changedBy} changed it ${when(f.changedAt)}` : f.made ? `${f.made} made it ${when(f.editedAt)}` : `changed ${when(f.editedAt)}`}${D().accounts.length > 1 ? `, ${f.account}` : ''}`;
  function rowHtml(f, i) {
    const sure = ui.sure === f.id;
    return `<div class="gfr${f.gone ? ' gone' : ''}${ui.fresh.has(f.id) ? ' fly' : ''}" style="--i:${Math.min(i, 10)}" data-k="${esc(f.id)}"><span class="gfi">${icon(f.kind)}</span><button type="button" class="gfn" data-do="gfOpen" data-v="${esc(f.id)}" title="${esc(f.name)}"><b>${esc(f.name)}</b><small class="${f.gone ? 'warn' : ''}">${esc(about(f))}</small></button>
      ${
        sure
          ? `<div class="apb" data-k="sure">${button('gfKeep', 'Keep it')}${button('gfDrop', 'Take it away', { v: f.id, cls: 'red', label: `Take ${f.name} away from your Bots` })}</div>`
          : `<div class="apf" data-k="who" role="group" aria-label="Who may use ${esc(f.name)}">${BrokApps.faces(f.bots, f.name, { tag: 'data-do="gfBot"', val: b => `${f.id}|${b}`, wide: true })}</div>
      <select class="fld gfm" data-k="mode" data-ch="gfMode" data-id="${esc(f.id)}" aria-label="What Bots may do with ${esc(f.name)}">${MODE.map(([v, t]) => `<option value="${v}"${f.mode === v ? ' selected' : ''}>${t}</option>`).join('')}</select>
      <button type="button" class="gfx" data-k="x" data-do="gfSure" data-v="${esc(f.id)}" aria-label="Take ${esc(f.name)} away">${ICONX}</button>`
      }</div>`;
  }
  const ICONX =
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  const go = (href, words) => `<a href="${href}" target="_blank" rel="noreferrer">${words}</a>`;
  function setup() {
    return `<section class="gfset" data-k="set"><h3>Once, before the first file</h3><p>Google wants every copy of Brok to have its own key. It is free and takes about five minutes.</p>
      <ol><li>Make a project and switch on ${go('https://console.cloud.google.com/apis/library/drive.googleapis.com', 'Drive')}, ${go('https://console.cloud.google.com/apis/library/sheets.googleapis.com', 'Sheets')}, ${go('https://console.cloud.google.com/apis/library/docs.googleapis.com', 'Docs')} and ${go('https://console.cloud.google.com/apis/library/slides.googleapis.com', 'Slides')}.</li>
      <li>Open ${go('https://console.cloud.google.com/auth/audience', 'Audience')}, choose External and press Publish app. If you skip this, Google signs you out every seven days.</li>
      <li>Open ${go('https://console.cloud.google.com/auth/clients/create', 'Create client')}, choose Desktop app, and copy the two values here.</li></ol>
      <div class="gfkeys"><label>Client ID<input class="fld" id="gfid" autocomplete="off" spellcheck="false" placeholder="1234-abc.apps.googleusercontent.com" data-in="keep" value="${ST.draft('gfid')}"></label><label>Client secret<input class="fld" id="gfsec" type="password" autocomplete="off" placeholder="GOCSPX-" data-in="keep" value="${ST.draft('gfsec')}"></label>${button('gfClient', 'Save', { cls: 'pri', off: ui.busy === 'client' })}</div>${ui.bad ? `<p class="badt" role="alert">${esc(ui.bad)}</p>` : ''}</section>`;
  }
  function html() {
    const g = D();
    if (!g) return ST.problem('gfiles') || '<p class="dim" style="margin-top:18px">Looking…</p>';
    const own = g.files.filter(f => !f.made);
    const made = g.files.filter(f => f.made);
    const out = g.accounts.filter(a => a.out);
    const acts = g.wait
      ? `<span class="shim" role="status" data-k="w">Pick your files in the browser window</span>${button('gfAgain', 'Open it again')}${button('gfStop', 'Cancel')}`
      : `${button('gfPick', out.length ? 'Sign in and pick again' : 'Pick files in Google', { cls: 'pri' })}${g.added ? `<span role="status" data-k="ok" class="gfok">${g.added === 1 ? 'One file added' : `${g.added} files added`}</span>` : ''}`;
    return `<div class="apx gfx0">${g.ready ? `<div class="gfacts" data-k="acts">${acts}</div>${g.fault && !g.wait ? `<p class="badt" role="alert" data-k="bad">${esc(g.fault)}</p>` : ''}${out.length ? `<p class="badt" role="alert" data-k="out">Google signed you out of ${esc(out.map(a => a.email).join(' and '))}.</p>` : ''}` : setup()}
      ${own.length ? `<section data-k="own"><div class="aph"><h3>Files you picked</h3><span>Click a face to let that Bot in</span></div>${own.map(rowHtml).join('')}</section>` : g.ready ? '<p class="apnone" data-k="none">No files yet. Pick a sheet, a document or slides, and your Bots can work in them.</p>' : ''}
      ${made.length ? `<section data-k="made"><div class="aph"><h3>Made by your Bots</h3></div>${made.map(rowHtml).join('')}</section>` : ''}
      ${g.accounts.length || g.ready ? `<div class="gfend" data-k="end">${g.accounts.map(a => (ui.sure === a.email ? `<span>${esc(a.email)}</span>${button('gfKeep', 'Stay connected')}${button('gfOut', 'Disconnect', { v: a.email, cls: 'red' })}` : `<span>${esc(a.email)}</span><button type="button" class="lnk" data-do="gfSure" data-v="${esc(a.email)}">Disconnect Google</button>`)).join('')}${!g.accounts.length ? '<button type="button" class="lnk" data-do="gfUnclient">Use another key</button>' : ''}</div>` : ''}</div>`;
  }
  ST.page('google', {
    title: 'Google files',
    sub: 'Your Bots can open and change only the files you pick here. They see nothing else in your Drive.',
    needs: ['gfiles'],
    html,
    enter: () => {
      ui.was = null;
      ui.fresh.clear();
    },
    leave: () => {
      ui.sure = ui.bad = '';
    },
    does: {
      gfPick: () => op('gfiles-pick'),
      gfAgain: () => api('gfiles-reopen'),
      gfStop: () => op('gfiles-cancel'),
      gfOpen: id => api('gfiles-open', { id }),
      gfSure: id => {
        ui.sure = id;
        ST.draw();
      },
      gfKeep: () => {
        ui.sure = '';
        ST.draw();
      },
      gfDrop: async id => {
        ui.sure = '';
        await op('gfiles-remove', { id });
      },
      gfOut: async email => {
        ui.sure = '';
        await op('gfiles-out', { email });
      },
      gfUnclient: () => op('gfiles-unclient'),
      gfMode: async (mode, el) => {
        try {
          await op('gfiles-mode', { id: el.dataset.id, mode });
        } catch (e) {
          toast(e.message);
          news();
        }
      },
      gfBot: async v => {
        const [id, b] = v.split('|');
        const f = D().files.find(x => x.id === id);
        f.bots = f.bots.includes(b) ? f.bots.filter(x => x !== b) : [...f.bots, b];
        ST.draw();
        BrokApps.hop(`.apx [data-v="${CSS.escape(v)}"] .face`);
        await op('gfiles-bots', { id, bots: f.bots });
      },
      gfClient: async () => {
        ui.bad = '';
        ui.busy = 'client';
        ST.draw();
        try {
          await op('gfiles-client', {
            id: document.getElementById('gfid').value,
            secret: document.getElementById('gfsec').value,
          });
          delete ST.st.drafts.gfid;
          delete ST.st.drafts.gfsec;
        } catch (e) {
          ui.bad = e.message;
        } finally {
          ui.busy = '';
          ST.draw();
        }
      },
    },
  });

  const num = v => /^[-−+]?[£$€¥]?\s?[\d.,]+\s?(%|[£$€¥])?$/.test(v);
  function grid(g, i, done) {
    let last = -1;
    const right = g.cols.map((_, z) => g.rows.some(r => !r.head && num(r.cells[z].v)));
    return `<div class="gfw" data-k="g${i}" tabindex="0" role="region" aria-label="${esc(g.tab)}">${g.many ? `<b class="gft">${esc(g.tab)}</b>` : ''}<table class="gfg"><thead><tr><th></th>${g.cols.map(c => `<th scope="col">${c}</th>`).join('')}</tr></thead><tbody>${g.rows
      .map((r, y) => {
        const gap = last > 0 && r.n > last + 1;
        last = r.n;
        return `${gap ? `<tr class="gap" aria-hidden="true"><td colspan="${g.cols.length + 1}"></td></tr>` : ''}<tr class="${r.head ? 'hd' : ''}"><th scope="row">${r.n}</th>${r.cells.map((c, z) => `<td class="${right[z] ? 'n' : ''}${c.chg ? ' chg' : ''}"${c.v.length > 26 ? ` title="${esc(c.v)}"` : ''}>${c.chg ? `<span style="--d:${Math.min(y * 4 + z, 20) * 35}ms">${c.was && !done ? `<s><span class="sr-only">was </span>${esc(c.was)}</s>` : ''}${esc(c.v) || (done ? '' : '<em>empty</em>')}</span>` : esc(c.v)}</td>`).join('')}</tr>`;
      })
      .join('')}</tbody></table></div>`;
  }
  const spot = (s, done) =>
    `<p>${s.end && !done ? '<small>At the end</small>' : ''}${s.segs.map(x => (x.t !== undefined ? `<span class="g0">${esc(x.t)}</span>` : `${x.was && !done ? `<s><span class="sr-only">was </span>${esc(x.was)}</s>${x.now ? ' ' : ''}` : ''}${x.now ? `<span class="w">${esc(x.now)}</span>` : ''}`)).join('')}</p>`;
  const things = (a, n) =>
    a.kind === 'sheet' ? (n === 1 ? 'One cell' : `${n} cells`) : n === 1 ? 'One place' : `${n} places`;
  function askHtml(r) {
    const a = r.b.message.ask;
    const me = byId(cur);
    const n = esc(me?.name || 'the Bot');
    const st = a.status;
    const done = st === 'done';
    const small = ['no', 'gone', 'undone', 'unsure'].includes(st);
    const btn = (act, words, cls = '') =>
      `<button type="button" class="btn ${cls}" data-gc="${act}"${st === 'saving' ? ' disabled' : ''}>${words}</button>`;
    const verb = a.count === 1 ? 'changes' : 'change';
    const line =
      st === 'ask'
        ? `${esc(a.why ? a.why.replace(/([^.!?])$/, '$1.') + ' ' : '')}${things(a, a.count)} ${verb}, the rest stays.`
        : st === 'saving'
          ? 'Saving it now'
          : done
            ? `In the ${WORD[a.kind].toLowerCase()} now. ${things(a, a.count)} changed.${a.always ? ` From now on ${n} changes this file without asking.` : ''}`
            : {
                no: 'Nothing was changed.',
                gone: 'No longer needed. Nothing was changed.',
                undone: 'Undone. It is as it was before.',
                unsure: 'Brok was closed while saving. Open the file to see if it went in.',
              }[st];
    const all = more.has(r.id);
    const spots = a.spots && (all ? a.spots : a.spots.slice(0, 4));
    const body = small
      ? ''
      : a.grids
        ? a.grids
            .map((g, i) => grid({ ...g, many: a.grids.length > 1 || g.tab !== 'Sheet1' }, i, done))
            .join('') +
          (a.more ? `<p class="gfmo">and ${a.more} more ${a.more === 1 ? 'cell' : 'cells'}</p>` : '')
        : `<div class="gfd" data-k="d">${spots.map(s => spot(s, done)).join('')}</div>${a.spots.length > spots.length ? `<button type="button" class="lnk" data-gc="more">Show all ${a.spots.length}</button>` : ''}`;
    return `<div class="row apa gfc ${st}" data-morph="s" data-row="${esc(r.id)}"><section>${face(me, 's32')}<div class="apt"><h4 data-k="h">${icon(a.kind, 22)}<span title="${esc(a.name)}">${esc(a.name)}</span></h4><p data-k="l-${st}" role="status" class="${st === 'saving' ? 'shim' : ''}">${line}</p>${a.fault ? `<p class="warn" role="alert" data-k="bad">${esc(a.fault)}</p>` : ''}${a.risky && st === 'ask' ? '<p class="warn" data-k="rk">One of these formulas loads something from the internet and could send what is in the sheet. Say yes only if you know why.</p>' + (a.reach || []).map(x => `<p class="gfre" data-k="re-${esc(x.at)}"><b>${esc(x.at)}</b> <code>${esc(x.v)}</code></p>`).join('') : ''}${body}
      ${st === 'ask' || st === 'saving' ? `<div class="apb" data-k="b">${btn('go', `Put it in the ${WORD[a.kind].toLowerCase()}`, 'pri')}${a.risky ? '' : btn('always', 'Always for this file')}${btn('edit', 'Change something', 'ghost')}${btn('no', 'Not now', 'ghost')}</div>` : done || st === 'unsure' ? `<div class="apb" data-k="o">${btn('open', `Open the ${WORD[a.kind].toLowerCase()}`)}${a.undo ? btn('undo', 'Undo', 'ghost') : ''}</div>` : ''}</div></section></div>`;
  }
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-gc]');
    if (!b) return;
    const id = b.closest('[data-row]').dataset.row;
    const a = rows.get(id).b.message.ask;
    const act = b.dataset.gc;
    if (act === 'more') {
      more.add(id);
      return schedule();
    }
    b.disabled = true;
    try {
      if (act === 'open') await api('gfiles-open', { id: a.file });
      else await api('gfile-reply', { id, act, agentId: cur });
      if (act === 'edit') {
        addQuote(`The change to ${a.name}`, a.why || 'The change you wanted to make', 300);
        $('input').focus();
      }
    } catch (er) {
      toast(er.message);
    } finally {
      b.disabled = false;
    }
  });
  return { news, askHtml, icon };
})();
