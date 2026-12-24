window.BrokSkill = (() => {
  const { esc, paint } = Kit;
  let V = null;
  const btn = (act, words, cls = 'btn', more = '') =>
    `<button type="button" class="${cls}" data-skv="${act}"${more}>${words}</button>`;
  const ORD = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth'];
  const ord = i => (ORD[i] ? `${ORD[i]} version` : `Version ${i + 1}`);
  const when = t => {
    if (!t) return '';
    const d = new Date(t);
    const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 864e5);
    const clock = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    return days < 1
      ? `Today, ${clock}`
      : days < 2
        ? `Yesterday, ${clock}`
        : d.toLocaleDateString('en-GB', {
            day: 'numeric',
            month: 'long',
            ...(d.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }),
          });
  };

  function lcs(a, b, same = (x, y) => x === y) {
    let s = 0;
    let e = 0;
    while (s < a.length && s < b.length && same(a[s], b[s])) s++;
    while (e < a.length - s && e < b.length - s && same(a[a.length - 1 - e], b[b.length - 1 - e])) e++;
    const A = a.slice(s, a.length - e);
    const B = b.slice(s, b.length - e);
    const n = A.length;
    const m = B.length;
    const out = a.slice(0, s).map((x, i) => ['=', x, b[i]]);
    if (n * m > 9e6) {
      for (const x of A) out.push(['-', x]);
      for (const y of B) out.push(['+', y]);
    } else {
      const w = m + 1;
      const t = new Uint32Array((n + 1) * w);
      for (let i = n - 1; i >= 0; i--)
        for (let j = m - 1; j >= 0; j--)
          t[i * w + j] = same(A[i], B[j])
            ? t[(i + 1) * w + j + 1] + 1
            : Math.max(t[(i + 1) * w + j], t[i * w + j + 1]);
      let i = 0;
      let j = 0;
      while (i < n || j < m)
        if (i < n && j < m && same(A[i], B[j])) out.push(['=', A[i++], B[j++]]);
        else if (i < n && (j >= m || t[(i + 1) * w + j] >= t[i * w + j + 1])) out.push(['-', A[i++]]);
        else out.push(['+', B[j++]]);
    }
    for (let i = e; i > 0; i--) out.push(['=', a[a.length - i], b[b.length - i]]);
    return out;
  }
  const tokens = s => s.match(/\s+|[\p{L}\p{N}_]+(?:['’.-][\p{L}\p{N}_]+)*|[^\s\p{L}\p{N}_]/gu) || [];
  const bag = s => new Set(tokens(s.toLowerCase()).filter(x => /[\p{L}\p{N}]/u.test(x)));
  const start = (a, b) => {
    const x = tokens(a.toLowerCase()).filter(t => /[\p{L}\p{N}]/u.test(t));
    const y = tokens(b.toLowerCase()).filter(t => /[\p{L}\p{N}]/u.test(t));
    let n = 0;
    while (n < x.length && x[n] === y[n]) n++;
    return n;
  };
  function close(a, b) {
    const A = bag(a);
    const B = bag(b);
    if (!A.size || !B.size) return 0;
    let n = 0;
    for (const x of A) if (B.has(x)) n++;
    return Math.max(n / Math.max(A.size, B.size), start(a, b) > 2 ? 0.5 : 0);
  }
  function words(a, b) {
    const runs = [];
    for (const [k, x] of lcs(tokens(a), tokens(b))) {
      const l = runs.at(-1);
      if (l?.k === k) l.t += x;
      else runs.push({ k, t: x });
    }
    for (let i = 1; i < runs.length - 1; i++)
      if (
        runs[i].k === '=' &&
        runs[i - 1].k !== '=' &&
        runs[i + 1].k !== '=' &&
        [...runs[i].t.matchAll(/[\p{L}\p{N}]+/gu)].length < 2
      )
        runs[i].k = 'both';
    const out = [];
    for (let i = 0; i < runs.length; i++) {
      const r = runs[i];
      const l = out.at(-1);
      if (r.k === 'both') {
        l.o += r.t;
        l.n += r.t;
      } else if (r.k === '=') out.push({ k: '=', t: r.t });
      else {
        const x = l?.k === 'x' ? l : (out.push({ k: 'x', o: '', n: '' }), out.at(-1));
        r.k === '-' ? (x.o += r.t) : (x.n += r.t);
      }
    }
    return out;
  }
  function compare(old, now) {
    const lines = s => s.split('\n').map(x => x.trimEnd());
    const raw = lcs(lines(old), lines(now));
    const out = [];
    for (let i = 0; i < raw.length;) {
      if (raw[i][0] === '=') {
        out.push({ k: '=', t: raw[i++][1] });
        continue;
      }
      const gone = [];
      const add = [];
      while (i < raw.length && raw[i][0] !== '=') {
        (raw[i][0] === '-' ? gone : add).push(raw[i][1]);
        i++;
      }
      let g = 0;
      for (const n of add) {
        let hit = -1;
        let top = gone.length === add.length ? 0.15 : 0.4;
        if (n.trim())
          for (let j = g; j < Math.min(gone.length, g + 40); j++) {
            const c = close(gone[j], n);
            if (c > top) {
              top = c;
              hit = j;
            }
          }
        if (hit < 0) {
          out.push({ k: '+', t: n });
          continue;
        }
        while (g < hit) out.push({ k: '-', t: gone[g++] });
        out.push({ k: '~', w: words(gone[g++], n), t: n });
      }
      while (g < gone.length) out.push({ k: '-', t: gone[g++] });
    }
    return out.filter(x => x.k === '=' || x.k === '~' || x.t.trim());
  }
  const NEAR = 2;
  const LONG = 7;
  function shape(list) {
    let code = false;
    for (const x of list) {
      const t = x.t;
      if (/^\s*(```|~~~)/.test(t)) {
        x.fence = true;
        if (x.k !== '-') code = !code;
      } else if (code) x.code = true;
      else {
        const h = /^(#{1,6})\s+/.exec(t);
        const b = /^(\s*)([-*•]|\d+[.)])\s+/.exec(t);
        if (h) x.head = h[1].length;
        else if (b) {
          x.deep = Math.min(4, Math.floor(b[1].replace(/\t/g, '  ').length / 2));
          x.mark = /\d/.test(b[2]) ? b[2].replace(')', '.') : '•';
        }
        x.cut = h?.[0].length || b?.[0].length || 0;
      }
    }
    return list;
  }
  const clean = s =>
    esc(s)
      .replace(/\*\*(?=\S)|(?<=\S)\*\*/g, '')
      .replace(/`/g, '');
  function lineHtml(x, i) {
    if (x.fence) return '';
    const w = (t, d = i) =>
      `<span class="w" style="animation-delay:${Math.min(12, d) * 60}ms">${clean(t)}</span>`;
    const o = t => `<span class="o">${clean(t)}</span>`;
    let body;
    if (x.k === '~') {
      let cut = x.cut || 0;
      let first = true;
      body = x.w
        .map(r => {
          if (r.k === '=') {
            const t = r.t.slice(cut);
            cut = Math.max(0, cut - r.t.length);
            return clean(t);
          }
          const [, a, gone, z] = /^(\s*)([\s\S]*?)(\s*)$/.exec(r.o);
          const [, b, add, y] = /^(\s*)([\s\S]*?)(\s*)$/.exec(first && cut ? r.n.slice(cut) : r.n);
          if (cut) cut = Math.max(0, cut - r.n.length);
          first = false;
          return `${V.out && gone ? `${esc(a)}${o(gone)}${add ? ' ' : esc(z)}` : ''}${add ? `${V.out && gone ? '' : esc(b)}${w(add)}${esc(y)}` : V.out && gone ? '' : esc(b || y)}`;
        })
        .join('');
    } else {
      const t = x.t.slice(x.cut || 0);
      body = x.k === '+' ? w(t) : x.k === '-' ? o(t) : clean(t);
    }
    const cls = `${x.head ? `h${Math.min(3, x.head)}` : ''}${x.code ? ' code' : ''}${x.k === '=' ? ' g0' : ''}`;
    const st = x.deep ? ` style="margin-inline-start:${x.deep * 20}px"` : '';
    return `<p class="${cls}${x.mark ? ' li' : ''}"${st}>${x.mark ? `<i>${x.mark}</i><span>${body}</span>` : body}</p>`;
  }
  function docHtml() {
    const v = V.data.versions;
    const i = V.at;
    const list = (V.diffs[i] ??= shape(
      i ? compare(v[i - 1].body, v[i].body) : v[i].body.split('\n').map(t => ({ k: '=', t })),
    )).filter(x => (x.t.trim() || x.k === '~') && (V.out || x.k !== '-'));
    if (!i) return { html: list.map(lineHtml).join(''), changed: false, gone: false };
    const near = new Uint8Array(list.length);
    list.forEach((x, n) => {
      if (x.k !== '=')
        for (let j = Math.max(0, n - NEAR); j <= Math.min(list.length - 1, n + NEAR); j++) near[j] = 1;
    });
    let html = '';
    let n = 0;
    let c = 0;
    while (n < list.length) {
      if (near[n]) {
        html += lineHtml(list[n], list[n].k === '=' ? 0 : c++);
        n++;
        continue;
      }
      let e = n;
      while (e < list.length && !near[e]) e++;
      const key = `${i}:${n}`;
      const show = V.shown.has(key) || e - n < LONG;
      const some = list.slice(n, e).filter(x => !x.fence);
      html += show
        ? some.map(x => lineHtml(x, 0)).join('')
        : `<button type="button" class="skm" data-skv="more" data-v="${key}">Show the ${some.length} lines that stayed the same</button>`;
      n = e;
    }
    const all = V.diffs[i];
    return {
      html,
      changed: all.some(x => x.k !== '='),
      gone: all.some(x => x.k === '-' || (x.k === '~' && x.w.some(r => r.k === 'x' && r.o.trim()))),
    };
  }
  function draw() {
    if (!V?.root.isConnected) return;
    const a = byId(V.agentId) || { name: 'Your Bot' };
    const v = V.data.versions;
    const i = V.at;
    const last = i === v.length - 1;
    const d = docHtml();
    const title = !i
      ? v.length > 1
        ? 'How it began'
        : 'The skill as it is'
      : `Changed since the ${ord(i - 1).toLowerCase()}`;
    paint(
      V.root,
      `<button type="button" class="skb mclk" data-k="back" data-skv="back"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>${esc(a.name)}</button>
      <header class="skh" data-k="head">${face(a)}<div><h1>${esc(V.data.name.replace(/[-_]+/g, ' ').replace(/^\w/, c => c.toUpperCase()))}</h1><p>${v.length > 1 ? `A skill ${esc(a.name)} wrote and keeps improving` : `A skill ${esc(a.name)} wrote`}</p></div></header>
      <div class="sk2" data-k="two"><nav class="vs" aria-label="Versions">${v
        .map((x, n) => [x, n])
        .reverse()
        .map(
          ([x, n]) =>
            `<button type="button" data-k="v${n}" class="${n === i ? 'on' : ''}" aria-pressed="${n === i}" data-skv="at" data-v="${n}"><span>${n === v.length - 1 ? 'Now' : ord(n)}<small>${when(x.at)}</small></span></button>`,
        )
        .join('')}</nav>
      <section><div class="skt"><h2 aria-live="polite">${esc(title)}</h2>${last ? btn('file', 'Open the file', 'mclk') : V.undo ? '' : btn('use', 'Go back to this one')}</div>${V.undo ? `<div class="skd" data-k="undo"><span role="status">${esc(a.name)} uses this version from now on.</span>${btn('undo', 'Undo', 'mclk')}</div>` : ''}
      ${d.changed ? `<div class="key"><span><i></i>New words</span>${d.gone && V.out ? '<span><s>Taken out</s></span>' : ''}${d.gone ? btn('out', V.out ? 'Show only the new text' : 'Show what was taken out', 'mclk', ` aria-pressed="${!V.out}"`) : ''}</div>` : ''}<div class="doc2" data-k="d${i}" data-own="${i}${V.out}${[...V.shown].join()}">${d.html || '<p class="g0">It is empty.</p>'}</div></section></div>`,
    );
  }
  async function load(at) {
    const me = V;
    const data = await api('skill-story', { agentId: me.agentId, id: me.id });
    if (V !== me) return;
    Object.assign(V, { data, diffs: [], shown: new Set(), at: at ?? data.versions.length - 1 });
    draw();
  }
  async function open({ agentId, id }) {
    V = { agentId, id, out: true, shown: new Set() };
    view = 'skill';
    showPage();
    const p = $('page');
    p.innerHTML = '<div class="skv"></div>';
    V.root = p.firstElementChild;
    try {
      await load();
      enter(V.root);
      p.scrollTop = 0;
    } catch (e) {
      toast(e.message);
      back();
    }
  }
  async function back() {
    const id = V.agentId;
    V = null;
    await openAgent(id);
    openSide('info');
  }
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-skv]');
    if (!b || !V) return;
    const act = b.dataset.skv;
    try {
      if (act === 'back') return back();
      if (act === 'at') {
        V.at = +b.dataset.v;
        V.undo = 0;
        draw();
        return $('page').scrollTo({ top: 0 });
      }
      if (act === 'out') {
        V.out = !V.out;
        return draw();
      }
      if (act === 'more') {
        V.shown.add(b.dataset.v);
        return draw();
      }
      if (act === 'file') return await api('skill-open', { agentId: V.agentId, id: V.id });
      if (act === 'use') {
        b.disabled = true;
        const r = await api('skill-use', { agentId: V.agentId, id: V.id, key: V.data.versions[V.at].key });
        V.undo = r.undo;
        return draw();
      }
      if (act === 'undo') {
        b.disabled = true;
        await api('skill-use', { agentId: V.agentId, id: V.id, key: V.undo, undo: true });
        V.undo = 0;
        return draw();
      }
    } catch (er) {
      b.disabled = false;
      toast(er.message);
    }
  });
  return { open, compare };
})();
