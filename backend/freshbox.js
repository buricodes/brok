window.BrokFresh = (() => {
  const { esc, paint, ICONS } = Kit;
  const STEPS = [
    ['close', 'Closing everything'],
    ['clear', 'Clearing the disk'],
    ['new', 'Setting up a clean one'],
  ];
  const ORDER = ['close', 'clear', 'new', 'done'];
  const line = (d, c) =>
    `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const GO = line('M7 7l10 10M17 7L7 17', '#ff8a7a');
  const STAY = line('M5 12.5l4.500 4.500L19 7.500', '#54d08a');
  let V = null;
  const btn = (act, words, cls = 'btn', more = '') =>
    `<button type="button" class="${cls}" data-fb="${act}"${more}>${words}</button>`;
  const pic = () => `/brok/app/box-picture?agent=${encodeURIComponent(V.id)}&t=${Date.now()}`;
  function draw() {
    if (!V?.root.isConnected) return;
    const a = byId(V.id);
    const n = esc(a.name);
    const P = V.plan;
    const shared = P?.shared;
    const busy = isLive(V.id);
    const at = ORDER.indexOf(V.step);
    const over = V.step === 'done';
    const li = (l, i) =>
      l
        .filter(Boolean)
        .map(t => `<li>${i}<span>${t}</span></li>`)
        .join('');
    const screen = `<div class="fbs${V.step ? ' wip' : ''}" data-k="screen">${V.clean ? `<img class="now" src="${esc(V.clean)}" alt="">` : ''}${V.was ? `<img class="was" src="${esc(V.was)}" alt="${n}’s computer right now">` : ''}${over || !V.was ? `<span class="fbf${over ? ' up' : ''}" data-k="face${over}">${face(a, 's64')}</span>` : ''}</div>`;
    const ask = `<div data-k="ask"><h1>Start ${n}’s computer fresh?</h1><p class="dim">Good when a page went wrong, a login is stuck, or you do not trust what is on it any more. This cannot be undone.</p>
      <div class="fbg"><section><h2>Goes away</h2><ul>${li(['Open pages and downloads', `Programs ${n} installed`, !shared || V.alone ? 'Logins made on this computer' : ''], GO)}</ul></section><section><h2>Stays</h2><ul>${li(['Your chat, memories and skills', 'Everything in your Library', !shared || V.alone ? 'Its routines' : 'Its routines, and the logins your Bots share'], STAY)}</ul></section></div>
      ${V.fault ? `<p class="fbb" role="alert">${esc(V.fault)}</p>` : busy ? `<p class="fbb" role="status">${n} is working. Stop the job first, then start fresh.</p>` : ''}
      <div class="acts">${busy ? btn('stop', `Stop ${n}`) : btn('go', 'Start fresh', 'btn pri', P?.can ? '' : ' disabled')}${btn('back', 'Cancel')}${shared ? btn('alone', V.alone ? 'Shared logins will be left out too' : 'Leave shared logins out too', 'mclk', ` aria-pressed="${!!V.alone}"`) : ''}</div>${V.alone ? `<p class="dim fbn">${n} then signs in by itself, and its logins stay on its own computer. You can change that in Settings, Bots.</p>` : ''}</div>`;
    const run = `<div data-k="run"><h1 role="status">${over ? `${n} has a clean computer` : 'Starting fresh'}</h1><div class="fbl">${STEPS.map(([k, t], i) => `<div class="stp${at > i ? ' dn' : at === i ? ' on' : ''}" data-k="${k}">${ICONS.tick(16)}${t}</div>`).join('')}</div><p class="dim">${over ? 'It can carry on with its work now.' : 'This usually takes a few seconds.'}</p>${over ? `<div class="acts">${btn('back', 'Done', 'btn pri')}</div>` : ''}</div>`;
    paint(V.root, screen + (V.step ? run : ask));
  }
  async function show(url) {
    const i = new Image();
    i.src = url;
    await i.decode();
    return url;
  }
  async function open(id) {
    V = { id, step: '', alone: false };
    const me = V;
    view = 'fresh';
    showPage();
    const p = $('page');
    p.innerHTML = '<div class="fbx"></div>';
    V.root = p.firstElementChild;
    draw();
    enter(V.root);
    try {
      V.plan = await api('box-plan', { agentId: id });
      if (V !== me) return;
      if (!V.plan.can) V.fault = V.plan.why;
      if (V.plan.step) V.step = V.plan.step;
    } catch (e) {
      V.fault = e.message;
    }
    draw();
    if (V.plan?.on && !V.step) {
      const u = await show(pic()).catch(() => '');
      if (V === me && u) {
        V.was = u;
        draw();
      }
    }
  }
  async function back() {
    const id = V.id;
    V = null;
    await openAgent(id);
  }
  function step(id, k) {
    if (V?.id !== id || !ORDER.includes(k)) return;
    V.step = k;
    draw();
  }
  async function go() {
    const me = V;
    V.fault = '';
    V.step = 'close';
    draw();
    try {
      await api('box-renew', { agentId: V.id, alone: V.alone });
      if (V !== me) return;
      V.step = 'done';
      draw();
      await new Promise(r => setTimeout(r, 1200));
      const u = await show(pic()).catch(() => '');
      if (V === me && u) {
        V.clean = u;
        draw();
      }
    } catch (e) {
      if (V === me) {
        V.step = '';
        V.was = '';
        V.fault = e.message;
        draw();
      } else toast(e.message);
    }
  }
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-fb]');
    if (!b || !V) return;
    const act = b.dataset.fb;
    if (act === 'back') return back();
    if (act === 'alone') {
      V.alone = !V.alone;
      return draw();
    }
    if (act === 'stop') {
      b.disabled = true;
      return api('interrupt', { agentId: V.id }).catch(er => toast(er.message));
    }
    if (act === 'go') return go();
  });
  return {
    open,
    step,
    live: id => {
      if (V?.id === id) {
        V.fault = V.plan?.can === false ? V.fault : '';
        draw();
      }
    },
  };
})();
