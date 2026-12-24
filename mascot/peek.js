(() => {
  const H = 34;
  const SLOPE = 46;
  const DEEP = 26;
  const SHALLOW = 10;
  const ROOM = 20;
  const px = n => n.toFixed(2);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const dip = document.getElementById('dip');
  const svg = dip.querySelector('path');
  const inside = dip.querySelector('.inside');
  const tint = dip.querySelector('.tint');
  const hang = dip.querySelector('.hang');
  const s = Object.fromEntries(['W', 'cx', 'dw', 'dh'].map(k => [k, { x: 0, v: 0, to: 0 }]));
  let now = null;
  let line = null;
  let html = '';
  let raf = 0;
  let last = 0;
  let moving = false;
  let sinkT = null;
  let waitT = null;
  let waitKey = '';
  let rest = 300;
  let openedAt = 0;

  function edge(depth, left, right) {
    const b = px(H + depth);
    const h = SLOPE * 0.5;
    const top = px(H);
    return `H${px(right + SLOPE)}C${px(right + h)} ${top} ${px(right + h)} ${b} ${px(right)} ${b}H${px(left)}C${px(left - h)} ${b} ${px(left - h)} ${top} ${px(left - SLOPE)} ${top}`;
  }
  function shape(mid, W, cx, dw, dh) {
    const L = mid - W / 2;
    const R = mid + W / 2;
    const c = 14 * 1.28;
    const k = c * 0.36;
    const top = px(H);
    return (
      `M${px(L - 12)} 0H${px(R + 12)}C${px(R + 4)} 0 ${px(R)} 4 ${px(R)} 12V${px(H - c)}C${px(R)} ${px(H - k)} ${px(R - k)} ${top} ${px(R - c)} ${top}` +
      `${dh > 0.2 ? edge(dh, cx - dw / 2, cx + dw / 2) : ''}H${px(L + c)}C${px(L + k)} ${top} ${px(L)} ${px(H - k)} ${px(L)} ${px(H - c)}V12C${px(L)} 4 ${px(L - 4)} 0 ${px(L - 12)} 0Z`
    );
  }
  function wake() {
    if (!raf) {
      last = performance.now();
      raf = requestAnimationFrame(tick);
    }
  }
  function tick(t) {
    raf = 0;
    const dt = Math.min(0.032, (t - last) / 1000);
    last = t;
    let busy = false;
    for (const [k, p] of Object.entries(s)) {
      if (calm.matches) {
        p.x = p.to;
        p.v = 0;
        continue;
      }
      const stiff = k === 'dh' ? 520 : 440;
      for (let i = 0; i < 4; i++) {
        p.v += ((-2 * Math.sqrt(stiff) * p.v - stiff * (p.x - p.to)) * dt) / 4;
        p.x += (p.v * dt) / 4;
      }
      if (Math.abs(p.x - p.to) < 0.02 && Math.abs(p.v) < 0.5) {
        p.x = p.to;
        p.v = 0;
      } else busy = true;
    }
    const depth = Math.max(0, s.dh.x);
    const d = shape(innerWidth / 2, s.W.x, s.cx.x, s.dw.x, depth);
    svg.setAttribute('d', d);
    inside.style.clipPath = `path("${d}")`;
    tint.style.transform = `translate(${px(s.cx.x - 150)}px, ${H - 0.5}px)`;
    tint.style.opacity = Math.min(1, depth / DEEP) ** 2;
    if (busy) return wake();
    if (!now) {
      dip.dataset.on = '0';
      for (const el of hang.querySelectorAll('.ln:not(.on)')) el.remove();
    }
  }
  function aim() {
    s.dh.to = !now ? 0 : moving ? SHALLOW : DEEP;
    if (!now) {
      s.W.to = rest;
      return wake();
    }
    const mid = innerWidth / 2;
    s.dw.to = line.offsetWidth;
    s.W.to = Math.max(rest, s.dw.to + SLOPE * 2 + ROOM * 2);
    const room = s.W.to / 2 - ROOM - SLOPE - s.dw.to / 2;
    s.cx.to = Math.max(mid - room, Math.min(mid + room, now.x));
    line.style.left = s.cx.to + 'px';
    if (s.dh.x < 2)
      for (const k of ['cx', 'dw']) {
        s[k].x = s[k].to;
        s[k].v = 0;
      }
    wake();
  }
  function show(spot) {
    const same = now && now.key === spot.key;
    if (same)
      for (const [k, v] of Object.entries(spot.live || {})) {
        const el = line.querySelector(`[data-live="${k}"]`);
        if (el && el.textContent !== v) el.textContent = v;
      }
    if (same && spot.html === html && Math.abs(spot.x - now.x) < 0.5) return;
    if (!now) {
      rest = spot.rest;
      s.W.x = rest;
      s.W.v = 0;
      dip.dataset.on = '1';
      document.body.dataset.peek = '1';
    }
    if (!same) {
      clearTimeout(sinkT);
      moving = !!now && s.dh.x > SHALLOW;
      if (moving)
        sinkT = setTimeout(() => {
          moving = false;
          aim();
        }, 110);
      if (line) {
        const old = line;
        old.classList.remove('on');
        setTimeout(() => old.remove(), 160);
      }
      line = document.createElement('div');
      line.className = 'ln ' + (spot.cls || '');
      hang.append(line);
    }
    now = spot;
    html = spot.html;
    line.innerHTML = html;
    for (const [k, v] of Object.entries(spot.live || {})) {
      const el = line.querySelector(`[data-live="${k}"]`);
      if (el) el.textContent = v;
    }
    tint.style.color = spot.ink;
    if (!same) {
      void line.offsetWidth;
      line.classList.add('on');
    }
    aim();
  }
  function hide() {
    soon('');
    if (!now) return;
    now = null;
    html = '';
    moving = false;
    clearTimeout(sinkT);
    line?.classList.remove('on');
    line = null;
    document.body.dataset.peek = '0';
    aim();
  }
  function soon(key, ms, fn) {
    if (waitKey === key) return;
    waitKey = key;
    clearTimeout(waitT);
    if (fn)
      waitT = setTimeout(() => {
        waitKey = '';
        fn();
      }, ms);
  }

  const spotAt = (root, x, y, top) =>
    y > top + H + 2
      ? null
      : [...root.querySelectorAll('[data-peek]')]
          .map(el => ({ el, r: el.getBoundingClientRect() }))
          .find(({ el, r }) => {
            const pad = el.dataset.peek.startsWith('bot:') ? 0 : 6;
            return x >= r.left - pad && x <= r.right + pad;
          });
  const inDip = (x, y, top) =>
    !!now && y > top + H - 4 && y < top + H + DEEP + 6 && Math.abs(x - s.cx.to) < s.dw.to / 2 + SLOPE * 0.5;

  function move({ root, x, y, top, over, rest: width, say, open, middle }) {
    const hit = spotAt(root, x, y, top);
    if (hit) {
      const key = hit.el.dataset.peek;
      const text = say(key);
      if (text) {
        const spot = { key, ...text, x: (hit.r.left + hit.r.right) / 2, rest: width };
        if (now?.key === key) {
          soon('on' + key);
          show({ ...spot, rest });
        } else soon('to' + key, now ? 0 : 70, () => show(spot));
        return true;
      }
    }
    if (inDip(x, y, top)) {
      const key = now.key;
      soon('in' + key, 240, () => open(key));
      return true;
    }
    if (over) {
      soon('mid', now ? 320 : root.querySelector('[data-peek]') ? 180 : 110, middle);
      return true;
    }
    if (now) {
      soon('off', 170, hide);
      return true;
    }
    soon('');
    return false;
  }
  function refresh(root, say) {
    if (!now) return;
    const el = [...root.querySelectorAll('[data-peek]')].find(n => n.dataset.peek === now.key);
    const text = el && say(now.key);
    if (!text) return hide();
    const r = el.getBoundingClientRect();
    show({ key: now.key, ...text, x: (r.left + r.right) / 2, rest });
  }
  dip.addEventListener('click', () => {
    if (now) api.onOpen(now.key);
  });
  const api = (window.peekKit = {
    move,
    hide,
    refresh,
    showing: () => now?.key || '',
    opened: () => {
      openedAt = Date.now();
    },
    justOpened: () => Date.now() - openedAt < 450,
    onOpen: () => {},
  });
})();
