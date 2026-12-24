window.BrokLibrary = (() => {
  const { esc, paint } = Kit;
  const STEP = 60;
  const KINDS = [
    ['all', 'All'],
    ['pinned', 'Pinned'],
    ['doc', 'Documents'],
    ['picture', 'Pictures'],
    ['table', 'Tables'],
    ['page', 'Pages'],
    ['video', 'Videos'],
  ];
  const PIN =
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4h6l-1 6 3 3v2H7v-2l3-3z"/><path d="M12 15v5"/></svg>';
  let items = null;
  let pins = [];
  let V = null;
  let deep = null;
  let deepFor = '';
  let wait = 0;
  let watch = null;
  let broken = new Set();
  let fault = '';
  const flat = s =>
    String(s || '')
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .toLowerCase();
  const url = x => `/brok/app/file?path=${encodeURIComponent(x.file)}`;
  const look = x =>
    x.page
      ? x.v
        ? `/brok/app/page-look?id=${esc(x.page)}&v=${x.v}`
        : ''
      : `/brok/app/look?path=${encodeURIComponent(x.file)}&v=${x.v}`;
  const len = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
  const day = t => {
    const d = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 864e5);
    return d < 1
      ? 'Today'
      : d < 2
        ? 'Yesterday'
        : new Date(t).toLocaleDateString('en-GB', {
            day: 'numeric',
            month: 'short',
            ...(new Date(t).getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }),
          });
  };
  const BY = [
    ['feel', 'Feeling'],
    ['topic', 'Topic'],
    ['person', 'Person'],
    ['dir', 'Folder'],
    ['', 'No folders'],
  ];
  const REST = { feel: 'Not sorted yet', topic: 'Not sorted yet', person: 'Everyone else' };
  const LAST = ['Something else', 'Fits anything', 'Not sorted yet', 'Everyone else', 'Other folders'];
  const raw = (x, by) => (by === 'dir' ? x.dir || 'Pages' : x.g?.[by] || '');
  let sizes = {};
  function count() {
    sizes = {};
    for (const [by] of BY)
      if (by) {
        const c = (sizes[by] = new Map());
        for (const x of items)
          if (!x.aside) {
            const n = raw(x, by);
            if (n) c.set(n, (c.get(n) || 0) + 1);
          }
      }
  }
  const least = by => (by === 'person' ? 3 : by === 'dir' ? 2 : 1);
  const group = (x, by) => {
    const n = raw(x, by);
    return n && sizes[by].get(n) >= least(by) ? n : by === 'dir' ? 'Other folders' : REST[by];
  };
  const usable = by => !by || [...sizes[by]].filter(([, n]) => n >= least(by)).length > 1;
  const is = (x, k) => k === 'all' || (k === 'pinned' ? pins.includes(x.id) : x.kind === k);
  const matches = (x, q) => {
    const hay = flat(`${x.title} ${x.name} ${x.from} ${byId(x.bot)?.name || ''}`);
    return flat(q)
      .split(/\s+/)
      .filter(Boolean)
      .every(w => hay.includes(w));
  };
  const found = () =>
    V.q ? items.filter(x => matches(x, V.q) || (deepFor === V.q && deep.has(x.id))) : items;
  const ext = x => /\.([a-z0-9]{1,5})$/i.exec(x.name)?.[1].toLowerCase() || '';

  function itemHtml(x, i) {
    const pinned = pins.includes(x.id);
    const b = byId(x.bot);
    const src = broken.has(x.id) ? '' : look(x);
    const who = b ? b.name : x.from;
    const pic = src
      ? `<img src="${src}" alt="" loading="lazy" decoding="async" draggable="false">`
      : `<span class="lbx">${x.page && b ? face(b, 's36') : `<span class="fi ${colourOf(ext(x))}">${esc(ext(x) || 'file')}</span>`}</span>`;
    return `<article class="lbi" data-k="${esc(x.id)}" data-lib="${esc(x.id)}" style="--i:${Math.min(i, 11)}"><button type="button" class="lbt" data-lbx="open" aria-label="Open ${esc(x.title)}">${pic}${x.kind === 'video' ? `<span class="lbl">${x.len ? len(x.len) : 'Video'}</span>` : ''}</button><button type="button" class="lbp${pinned ? ' on' : ''}" data-lbx="pin" aria-pressed="${pinned}" aria-label="Pin ${esc(x.title)}" title="${pinned ? 'Unpin' : 'Pin to the top'}">${PIN}</button><b title="${esc(x.name)}">${esc(x.title)}</b><small>${b ? face(b, 's16') : ''}<span>${esc([who, day(x.at)].filter(Boolean).join(', '))}</span></small></article>`;
  }
  function tiles(list) {
    const m = new Map();
    for (const x of list) {
      const n = group(x, V.by);
      if (!m.has(n)) m.set(n, []);
      m.get(n).push(x);
    }
    const at = n => {
      const i = LAST.indexOf(n);
      return i < 0 ? -1 : i;
    };
    return [...m]
      .sort((a, b) => at(a[0]) - at(b[0]) || b[1].length - a[1].length)
      .map(([n, l], i) => {
        const pics = l.filter(x => !broken.has(x.id) && look(x)).slice(0, 3);
        return `<button type="button" class="lbf" data-k="f:${esc(n)}" data-lbx="into" data-v="${esc(n)}" style="--i:${Math.min(i, 11)}"><span class="lbo n${pics.length}">${pics.map(x => `<span data-lib="${esc(x.id)}" data-k="${esc(x.id)}"><img src="${look(x)}" alt="" loading="lazy" decoding="async" draggable="false"></span>`).join('')}${pics.length ? '' : `<span class="lbx"><span class="fi ${colourOf(ext(l[0]))}">${esc(ext(l[0]) || 'file')}</span></span>`}</span><b>${esc(n)}</b><small>${l.length.toLocaleString('en-GB')} ${l.length === 1 ? 'item' : 'items'}</small></button>`;
      })
      .join('');
  }
  function draw() {
    if (!V?.root.isConnected) return;
    if (!items)
      return paint(
        V.root.querySelector('.lbg'),
        fault ? `<p class="lbn" role="alert">${esc(fault)}</p>` : '',
      );
    const every = found();
    const away = every.filter(x => x.aside).length;
    const hits = V.aside ? every.filter(x => x.aside) : every.filter(x => !x.aside);
    if (!usable(V.by)) V.by = '';
    const folders = V.by && !V.in && !V.q && !V.aside && V.kind !== 'pinned';
    const shown = hits
      .filter(x => is(x, V.kind) && (!V.in || group(x, V.by) === V.in))
      .sort(
        (a, b) =>
          pins.includes(b.id) - pins.includes(a.id) ||
          (pins.includes(a.id) ? pins.indexOf(a.id) - pins.indexOf(b.id) : 0),
      );
    paint(
      V.root.querySelector('.lbk'),
      items.length
        ? KINDS.map(([k, t]) => {
            const n = hits.filter(x => is(x, k)).length;
            return n || k === 'all' || k === V.kind
              ? `<button type="button" data-k="${k}" data-lbx="kind" data-v="${k}" class="${V.kind === k ? 'on' : ''}" aria-pressed="${V.kind === k}">${t} <small>${n.toLocaleString('en-GB')}</small></button>`
              : '';
          }).join('')
        : '',
    );
    const ways = BY.filter(([b]) => usable(b));
    paint(
      V.root.querySelector('.lbw'),
      !items.length
        ? ''
        : V.in || V.aside
          ? `<div class="lbc" data-k="in"><button type="button" class="mclk" data-lbx="out">All folders</button><h2>${esc(V.aside ? 'Set aside' : V.in)}</h2><small>${shown.length.toLocaleString('en-GB')} ${shown.length === 1 ? 'item' : 'items'}</small></div>${V.aside ? '<p class="lba">Your Bots looked at these and chose not to use them.</p>' : ''}`
          : ways.length > 1 && !V.q
            ? `<div class="lby" data-k="by" role="group" aria-label="Folders by"><span>Folders by</span>${ways.map(([b, t]) => `<button type="button" data-lbx="by" data-v="${b}" data-k="${b}" class="${V.by === b ? 'on' : ''}" aria-pressed="${V.by === b}">${t}</button>`).join('')}</div>`
            : '',
    );
    V.root.querySelector('.lbg').classList.toggle('folders', !!folders);
    paint(
      V.root.querySelector('.lbg'),
      folders ? tiles(shown) : shown.slice(0, V.max).map(itemHtml).join(''),
    );
    paint(
      V.root.querySelector('.lbr'),
      away && !V.aside && !V.in
        ? `${away.toLocaleString('en-GB')} more ${away === 1 ? 'was' : 'were'} set aside by your Bots. <button type="button" class="mclk" data-lbx="aside">Show ${away === 1 ? 'it' : 'them'}</button>`
        : '',
    );
    const none = V.root.querySelector('.lbn1');
    paint(
      none,
      shown.length
        ? ''
        : !items.length
          ? `<div class="lbz">${face(byId(S.main), 's64')}<b>Nothing here yet</b><p>Pictures, documents, tables and pages your Bots make for you will be kept here.</p></div>`
          : V.q
            ? `<p class="lbn">Nothing here matches “${esc(V.q)}”. <button type="button" class="mclk" data-lbx="clear">Show everything</button></p>`
            : `<p class="lbn">${V.kind === 'pinned' ? 'Nothing is pinned. Point at something and press the pin.' : 'Nothing of this kind yet.'} <button type="button" class="mclk" data-lbx="clear">Show everything</button></p>`,
    );
    V.more = !folders && shown.length > V.max;
  }
  async function load(fresh) {
    try {
      const r = await api('library', { fresh });
      items = r.items;
      pins = r.pins;
      fault = '';
      count();
      if (V && V.by === null)
        V.by =
          localStorage.getItem('brok.libBy') ??
          (items.length > 40 ? BY.find(([b]) => b && usable(b))?.[0] || '' : '');
    } catch (e) {
      fault = e.message;
    }
    draw();
  }
  async function open() {
    V = {
      q: '',
      kind: 'all',
      max: STEP,
      by: items ? localStorage.getItem('brok.libBy') : null,
      in: '',
      aside: false,
    };
    deep = null;
    deepFor = '';
    broken = new Set();
    showPage();
    const p = $('page');
    p.innerHTML = `<div class="libpage"><h1 class="ph">Library</h1><p class="psub">Everything your Bots made for you.</p><label class="lbs"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.500-3.500"/></svg><span class="sr-only">Find a file by name, Bot or what is in it</span><input type="search" maxlength="200" placeholder="Find by name, Bot or what is in it" autocomplete="off" spellcheck="false"></label><div class="lbk" role="group" aria-label="Kind"></div><div class="lbw"></div><div class="lbg"></div><div class="lbn1" role="status"></div><p class="lbr"></p><div class="lbe" aria-hidden="true"></div></div>`;
    V.root = p.firstElementChild;
    draw();
    watch?.disconnect();
    watch = new IntersectionObserver(
      l => {
        if (l.some(e => e.isIntersecting) && V?.more) {
          V.max += STEP;
          draw();
          watch.unobserve(l[0].target);
          watch.observe(l[0].target);
        }
      },
      { root: p, rootMargin: '900px' },
    );
    watch.observe(V.root.querySelector('.lbe'));
    await load(true);
  }
  function find(q) {
    V.q = q.trim();
    V.max = STEP;
    draw();
    clearTimeout(wait);
    if (!V.q) return;
    const asked = V.q;
    wait = setTimeout(async () => {
      const r = await api('library-find', { q: asked }).catch(() => null);
      if (!r || V?.q !== asked) return;
      deep = new Set(r.ids);
      deepFor = asked;
      draw();
    }, 180);
  }
  const need = id => items?.find(x => x.id === id);
  function show(x) {
    if (x.page) return openPage('pages', { item: x.page });
    if (
      (x.kind === 'video' && /\.(mp4|webm|mov|m4v)$/i.test(x.name)) ||
      (x.kind === 'picture' && !/\.heic$/i.test(x.name))
    )
      return window.look(url(x), x.kind === 'video' ? 'video' : 'image', x.title);
    return api('reveal', { path: x.file, open: true });
  }
  async function pin(x) {
    const on = !pins.includes(x.id);
    pins = (await api('library-pin', { id: x.id, on })).pins;
    draw();
  }
  function menuOf(el) {
    const x = need(el.dataset.lib);
    if (!x) return null;
    const on = pins.includes(x.id);
    return {
      title: x.title,
      items: [
        { label: 'Open', icon: 'open', run: () => show(x) },
        { label: on ? 'Unpin' : 'Pin to the top', icon: 'pin', run: () => pin(x) },
        x.file
          ? { label: 'Show in Finder', icon: 'folder', run: () => api('reveal', { path: x.file }) }
          : null,
        x.file
          ? {
              label: 'Give it to a Bot',
              icon: 'chat',
              sub: () =>
                S.agents
                  .filter(a => !a.room)
                  .slice(0, 12)
                  .map(a => ({
                    label: a.name,
                    face: a.avatarUrl ? '' : blob(a),
                    icon: 'chat',
                    run: async () => {
                      await openAgent(a.id);
                      pending.push({ path: x.file, name: x.name, size: x.size });
                      drawChips();
                      renderComposer();
                      $('input').focus();
                    },
                  })),
            }
          : null,
        x.page
          ? {
              label: 'Delete page',
              icon: 'trash',
              risky: true,
              run: async () => {
                await api('page-remove', { id: x.page });
                await BrokMore.gone(el);
                items = items.filter(y => y !== x);
                draw();
                BrokMore.back(el);
                toast('Page deleted');
              },
            }
          : null,
        x.file && !x.page
          ? {
              label: 'Move to Trash',
              icon: 'trash',
              risky: true,
              run: async () => {
                await api('trash', { path: x.file });
                await BrokMore.gone(el);
                items = items.filter(y => y !== x);
                draw();
                BrokMore.back(el);
                toast(`${x.title} is in the Trash`);
              },
            }
          : null,
      ],
    };
  }
  const run = f =>
    Promise.resolve()
      .then(f)
      .catch(e => toast(e.message));
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-lbx]');
    if (!b || !V) return;
    const act = b.dataset.lbx;
    const x = need(b.closest('[data-lib]')?.dataset.lib);
    if (act === 'kind') {
      V.kind = b.dataset.v;
      V.max = STEP;
      return draw();
    }
    if (act === 'by') {
      V.by = b.dataset.v;
      localStorage.setItem('brok.libBy', V.by);
      return draw();
    }
    if (act === 'into') {
      V.in = b.dataset.v;
      V.top = $('page').scrollTop;
      V.max = STEP;
      draw();
      $('page').scrollTop = 0;
      return V.root.querySelector('[data-lbx=out]')?.focus({ focusVisible: false, preventScroll: true });
    }
    if (act === 'aside') {
      V.aside = true;
      V.max = STEP;
      draw();
      return void ($('page').scrollTop = 0);
    }
    if (act === 'out') {
      const was = V.in;
      V.in = '';
      V.aside = false;
      draw();
      $('page').scrollTop = V.top || 0;
      return V.root
        .querySelector(`[data-lbx=into][data-v="${CSS.escape(was)}"]`)
        ?.focus({ focusVisible: false, preventScroll: true });
    }
    if (act === 'clear') {
      V.kind = 'all';
      V.in = '';
      V.aside = false;
      V.q = '';
      V.root.querySelector('input').value = '';
      V.root.querySelector('input').focus();
      return draw();
    }
    if (x) run(() => (act === 'pin' ? pin(x) : show(x)));
  });
  document.addEventListener('input', e => {
    if (e.target.closest('.lbs')) find(e.target.value);
  });
  document.addEventListener(
    'error',
    e => {
      const id = e.target.nodeName === 'IMG' && e.target.closest?.('[data-lib]')?.dataset.lib;
      if (id && !broken.has(id)) {
        broken.add(id);
        draw();
      }
    },
    true,
  );
  document.addEventListener('mouseover', e => {
    const t = e.target.closest?.('.lbt');
    if (!t || t.contains(e.relatedTarget)) return;
    const x = need(t.parentElement.dataset.lib);
    if (x?.kind !== 'video' || Kit.calm()) return;
    clearTimeout(t._go);
    t._go = setTimeout(() => {
      if (!t.isConnected) return;
      const v = Object.assign(document.createElement('video'), {
        src: url(x),
        muted: true,
        loop: true,
        playsInline: true,
      });
      v.addEventListener('playing', () => v.classList.add('on'), { once: true });
      t.append(v);
      v.play().catch(() => {});
    }, 160);
    t.addEventListener(
      'mouseleave',
      () => {
        clearTimeout(t._go);
        const v = t.querySelector('video');
        if (!v) return;
        v.pause();
        v.classList.remove('on');
        setTimeout(() => {
          v.removeAttribute('src');
          v.load();
          v.remove();
        }, 200);
      },
      { once: true },
    );
  });
  return {
    open,
    menuOf,
    news: () => {
      if (V?.root?.isConnected) load(true);
    },
  };
})();
