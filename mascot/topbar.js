(() => {
  const esc = s =>
    String(s ?? '').replace(
      /[&<>"']/g,
      c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  const ic = (d, w = 16) =>
    `<svg aria-hidden="true" width="${w}" height="16" viewBox="0 0 ${w} 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const BACK = ic('<path d="M12 4v8L6 8zM4.200 4v8" fill="currentColor"/>');
  const NEXT = ic('<path d="M4 4v8l6-4zM11.800 4v8" fill="currentColor"/>');
  const PLAY = ic('<path d="M5 3.400v9.200L12.400 8z" fill="currentColor"/>');
  const PAUSE = ic('<path d="M5.400 3.800v8.400M10.600 3.800v8.400" stroke-width="2.600"/>');
  let S = { shown: false, items: [], x: 0, y: 0, height: 32, sound: null, music: null };
  let power = null;
  let D = {};
  let blocked = false;
  let now = '';
  let html = '';
  let lookedAt = 0;
  let held = false;
  let grabbed = false;
  let offT = 0;
  let onT = 0;
  let wait = '';
  let lastX = 0;

  const long = sec => {
    const m = Math.round(sec / 60);
    return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
  };
  const left = m => {
    const at = m.at + (m.state === 'playing' ? (Date.now() - m.read) / 1000 : 0);
    const s = Math.max(0, Math.round(m.length - at));
    return `-${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };
  function musicSay(m) {
    if (!m) return null;
    if (m.state === 'unread')
      return {
        ink: '#E0559A',
        html: `<b>${esc(m.app)}</b><span class="t">Asking your Mac for permission</span>`,
      };
    if (m.state === 'denied')
      return {
        ink: '#E0559A',
        html: `<b>Brok can’t control ${esc(m.app)} yet</b><button class="sb" type="button" data-top="open" data-value="automation">Open settings</button>`,
      };
    if (m.state === 'stopped')
      return {
        ink: '#E0559A',
        html: `<b>${esc(m.app)}</b><span class="t">Nothing is playing</span><button class="sb" type="button" data-top="open" data-value="music">Open</button>`,
      };
    const b = (act, label, icon) =>
      `<button class="ib" type="button" data-top="music" data-value="${act}" aria-label="${label}">${icon}</button>`;
    return {
      ink: '#E0559A',
      live: { left: left(m) },
      html: `${m.art ? `<img class="art" alt="" src="${esc(m.art)}">` : '<span class="art"></span>'}<b title="${esc(m.artist)}">${esc(m.title)}</b><span class="grp">${b('back', 'Previous song', BACK)}${b('toggle', m.state === 'playing' ? 'Pause' : 'Play', m.state === 'playing' ? PAUSE : PLAY)}${b('next', 'Next song', NEXT)}</span><span class="t" data-live="left" style="min-width:32px;text-align:right"></span>`,
    };
  }
  function soundSay(s) {
    if (!s) return null;
    if (s.level === null)
      return {
        ink: '#9AA3B8',
        html: `<b>${esc(s.name)}</b><span class="t">Change the volume on the device itself</span>`,
      };
    const n = s.muted ? 0 : s.level;
    return {
      ink: '#9AA3B8',
      live: { level: String(n) },
      html: `<input type="range" min="0" max="100" aria-label="Volume" value="${n}" style="--v:${n}%"><span class="t" data-live="level" style="min-width:22px;text-align:right"></span><span class="more" style="max-width:170px;overflow:hidden;text-overflow:ellipsis">${esc(s.name)}</span>`,
    };
  }
  function batterySay(p) {
    if (!p) return null;
    const n = Math.round(p.level * 100);
    const note = p.charging
      ? n >= 99
        ? 'Full'
        : Number.isFinite(p.chargingTime) && p.chargingTime > 0
          ? `full in ${long(p.chargingTime)}`
          : 'Charging'
      : Number.isFinite(p.dischargingTime)
        ? `about ${long(p.dischargingTime)} left`
        : 'On battery';
    return {
      ink: p.charging ? '#2FD27A' : n <= 20 ? '#FF6B6B' : '#2FD27A',
      html: `<b>${n}%</b><span class="t">${note}</span><button class="sb" type="button" data-top="open" data-value="battery">Battery settings</button>`,
    };
  }
  function clockSay() {
    const soon = D.day?.soon;
    const day = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
    if (soon && soon.start > Date.now())
      return {
        ink: '#9B6BFF',
        html: `<b>${esc(soon.title)}</b><span class="t">in ${Math.max(1, Math.round((soon.start - Date.now()) / 60000))} min</span><button class="sb" type="button" data-top="open" data-value="clock">Open calendar</button>`,
      };
    return {
      ink: '#9B6BFF',
      html: `<b>${day}</b><button class="sb" type="button" data-top="open" data-value="clock">Open calendar</button>`,
    };
  }
  const signal = t => {
    const n = Number((plain(t).match(/(\d) /) || [])[1]);
    return n >= 3 ? 'Strong signal' : n === 2 ? 'Fair signal' : n === 1 ? 'Weak signal' : after(t);
  };
  const button = (value, label) =>
    `<button class="sb" type="button" data-top="open" data-value="${value}">${label}</button>`;
  const plain = t =>
    String(t || '')
      .replace(/[\u200e\u200f\u202a-\u202e]/g, '')
      .trim();
  const after = t => {
    const s = plain(t);
    const i = s.indexOf(',');
    return i < 0
      ? ''
      : s
          .slice(i + 1)
          .trim()
          .replace(/^./, c => c.toUpperCase());
  };
  function look(what) {
    if (Date.now() - lookedAt > 1500) {
      lookedAt = Date.now();
      window.mascot.topBar('look', what);
    }
  }
  function say(i) {
    const id = (i.identifier || '').replace('com.apple.menuextra.', '');
    const named = plain(i.title) || plain(i.description);
    if (id === 'battery')
      return (
        batterySay(power) || { html: `<b>${esc(plain(i.value))}</b>${button('battery', 'Battery settings')}` }
      );
    if (id === 'wifi')
      return {
        html: `<b>${esc(plain(i.description).split(',')[0])}</b><span class="t">${esc(signal(i.description))}</span>${button('wifi', 'Wi-Fi settings')}`,
        ink: '#2A8CFF',
      };
    if (id === 'clock') return clockSay();
    if (id === 'now-playing') {
      look('music');
      return musicSay(S.music) || { html: '<b>Now playing</b><span class="t">Nothing Brok can see</span>' };
    }
    if (id === 'sound' || (id === 'controlcenter' && S.sound)) {
      look('sound');
      return soundSay(S.sound) || { html: '<b>Sound</b>' };
    }
    const name = id
      ? named.split(',')[0]
      : i.app === 'SystemUIServer' || i.app === 'TextInputMenuAgent'
        ? named || 'Keyboard language'
        : i.app || named;
    const more = id ? after(named) : named && named !== name && named.length < 60 ? named : '';
    return {
      html: `<b>${esc(name || 'Menu bar item')}</b>${more ? `<span class="t">${esc(more)}</span>` : ''}`,
    };
  }
  const drop = document.getElementById('drop');
  const path = drop.querySelector('path');
  const inside = drop.querySelector('.inside');
  const tint = drop.querySelector('.tint');
  const hang = drop.querySelector('.hang');
  const SLOPE = 58;
  const DEEP = 28;
  const SHALLOW = 11;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const px = n => n.toFixed(2);
  const spring = {
    cx: { x: 0, v: 0, to: 0 },
    dw: { x: 0, v: 0, to: 0 },
    dh: { x: 0, v: 0, to: 0 },
    tp: { x: 33, v: 0, to: 33 },
  };
  let raf = 0;
  let last = 0;
  let moving = false;
  let sinkT = 0;
  let box = null;
  const keyOf = i => `${i.app}|${i.identifier || ''}|${i.title && !i.identifier ? i.title : ''}`;
  const itemNow = () => S.items.find(i => keyOf(i) === now);

  function shape(cx, dw, dh) {
    if (dh < 0.2) return '';
    const up = Math.max(-4, Math.min(S.height, spring.tp.x));
    const top = px(up - 0.5);
    const low = px(S.height + dh);
    const h = SLOPE / 2;
    const over = Math.max(0, Math.min(1, (cx + dw / 2 + SLOPE - innerWidth + 6) / (SLOPE * 0.2)));
    const L = cx - dw / 2;
    const R = cx + dw / 2 + over * SLOPE;
    return `M${px(L - SLOPE)} ${top}H${px(R + SLOPE)}C${px(R + h)} ${top} ${px(R + h)} ${low} ${px(R)} ${low}H${px(L)}C${px(L - h)} ${low} ${px(L - h)} ${top} ${px(L - SLOPE)} ${top}Z`;
  }
  let spaced = '';
  let painted = '';
  let downAt = -1e4;
  function paint(list) {
    const key = (list || []).join();
    if (key === painted) return;
    painted = key;
    const ink = document.getElementById('barink');
    ink.setAttribute('x2', innerWidth);
    ink.innerHTML = (list || [])
      .map((c, n) => `<stop offset="${(n + 0.5) / list.length}" stop-color="${c}"/>`)
      .join('');
    path.setAttribute('fill', list ? 'url(#barink)' : '#000');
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
    const s = spring;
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
    const d = shape(s.cx.x, s.dw.x, depth);
    path.setAttribute('d', d);
    inside.style.clipPath = d ? `path("${d}")` : 'inset(50%)';
    tint.style.transform = `translate(${px(s.cx.x - 150)}px, ${S.height - 0.5}px)`;
    tint.style.opacity = Math.min(1, depth / DEEP) ** 2;
    if (busy) return wake();
    if (!now) {
      drop.dataset.on = '0';
      hang.textContent = '';
    }
  }
  function aim() {
    spring.tp.to = S.shown ? S.height : -4;
    if (spring.dh.x < 2) {
      spring.tp.x = spring.tp.to;
      spring.tp.v = 0;
    }
    spring.dh.to = !now ? 0 : moving ? SHALLOW : DEEP;
    if (now) {
      const i = itemNow();
      const w = box.offsetWidth;
      const side = w / 2 + 18;
      spring.dw.to = w;
      if (i) spring.cx.to = Math.max(side, Math.min(innerWidth - side, i.x + i.w / 2));
      box.style.left = spring.cx.to + 'px';
      hang.style.top = S.height + 'px';
      if (spring.dh.x < 2)
        for (const k of ['cx', 'dw']) {
          spring[k].x = spring[k].to;
          spring[k].v = 0;
        }
    }
    wake();
  }
  function fill(i) {
    const r = say(i);
    const fresh = r.html !== html;
    if (fresh) {
      html = r.html;
      box.innerHTML = html;
    }
    for (const [k, v] of Object.entries(r.live || {})) {
      const el = box.querySelector(`[data-live="${k}"]`);
      if (el && el.textContent !== v) el.textContent = v;
    }
    tint.style.color = r.ink || '#8A8FA3';
    if (fresh) aim();
  }
  function show(i) {
    clearTimeout(sinkT);
    moving = !!now && spring.dh.x > SHALLOW;
    if (moving)
      sinkT = setTimeout(() => {
        moving = false;
        aim();
      }, 110);
    if (box) {
      const old = box;
      old.classList.remove('on');
      setTimeout(() => old.remove(), 160);
    }
    box = document.createElement('div');
    box.className = 'ln tl';
    hang.append(box);
    hang.style.top = S.height + 'px';
    html = '';
    now = keyOf(i);
    drop.dataset.on = '1';
    fill(i);
    void box.offsetWidth;
    box.classList.add('on');
  }
  function hide() {
    clearTimeout(offT);
    clearTimeout(onT);
    offT = onT = 0;
    wait = '';
    if (!now) return;
    now = '';
    html = '';
    moving = false;
    clearTimeout(sinkT);
    box?.classList.remove('on');
    box = null;
    grab(false);
    aim();
  }
  function grab(yes) {
    if (yes === grabbed) return;
    grabbed = yes;
    window.mascot.setInteractive(yes);
  }
  function inBox(x, y) {
    return (
      !!now &&
      y > S.height &&
      y < S.height + DEEP + 6 &&
      Math.abs(x - spring.cx.to) < spring.dw.to / 2 + SLOPE * 0.5
    );
  }
  function point(x, y) {
    if (held) return;
    if (blocked || S.menu) return hide();
    if (inBox(x, y)) {
      clearTimeout(offT);
      offT = 0;
      clearTimeout(onT);
      onT = 0;
      wait = '';
      return grab(true);
    }
    grab(false);
    const hit = S.shown && y <= S.height && S.items.find(i => x >= i.x - 3 && x < i.x + i.w + 5);
    if (hit) {
      clearTimeout(offT);
      offT = 0;
      const key = keyOf(hit);
      if (key === now) return fill(hit);
      if (key === wait) return;
      wait = key;
      clearTimeout(onT);
      onT = setTimeout(
        () => {
          onT = 0;
          wait = '';
          show(hit);
        },
        now ? 0 : Math.max(140, downAt + 550 - performance.now()),
      );
      return;
    }
    clearTimeout(onT);
    onT = 0;
    wait = '';
    if (!S.shown) return hide();
    if (now && !offT) offT = setTimeout(hide, 220);
  }

  drop.addEventListener('click', e => {
    const b = e.target.closest('[data-top]');
    if (b) window.mascot.topBar(b.dataset.top, b.dataset.value);
  });
  drop.addEventListener('pointerdown', e => {
    held = !!e.target.closest('input');
  });
  addEventListener('pointerup', () => {
    held = false;
  });
  drop.addEventListener('input', e => {
    const n = Number(e.target.value);
    e.target.style.setProperty('--v', n + '%');
    const t = box?.querySelector('[data-live="level"]');
    if (t) t.textContent = String(n);
    if (S.sound) {
      S.sound.level = n;
      S.sound.muted = false;
    }
    window.mascot.topBar('level', n);
  });
  document.addEventListener('mousemove', e => {
    if (now) point(e.clientX, e.clientY - drop.getBoundingClientRect().top);
  });
  window.mascot.onTopBar?.(s => {
    if (held && S.sound && s.sound) s.sound.level = S.sound.level;
    const was = S.mac;
    const up = S.shown;
    if (s.shown && !S.shown) downAt = performance.now();
    paint(s.colours);
    S = { ...s, items: s.items.length ? s.items : S.items };
    if (now && up !== S.shown) aim();
    point(s.x, s.y);
    const space = S.mac ? [...S.items, ...(S.menus || [])].map(i => i.x).join() : '';
    if (was !== S.mac || space !== spaced) {
      spaced = space;
      window.topBar.onChange();
    }
  });
  setInterval(() => {
    const i = now && !held && itemNow();
    if (i) fill(i);
  }, 1000);
  navigator
    .getBattery?.()
    .then(b => {
      power = b;
    })
    .catch(() => {});

  window.topBar = {
    onChange: () => {},
    room(w) {
      if (!S.mac || blocked) return null;
      const mid = innerWidth / 2;
      const all = [...S.items, ...(S.menus || [])];
      const half = w / 2;
      const HOLE = 88;
      const start = Math.min(...all.filter(i => i.x >= mid + 60).map(i => i.x));
      const end = Math.max(0, ...(S.menus || []).filter(i => i.x < mid - 60).map(i => i.x + i.w));
      const fit = free =>
        free >= half + 12 ? [half, 0] : free >= HOLE + 34 ? [Math.min(half, free), 1] : [HOLE, 2];
      const [L, left] = fit(mid - end - 4);
      const [R, right] = fit(start - mid - 5);
      return left || right ? { w: Math.round(L + R), shift: Math.round(R - L) / 2, left, right } : null;
    },
    settle(view, data, width) {
      D = data;
      blocked = !!data.mac;
      if (view !== 'closed') hide();
      else if (!S.mac && width !== lastX) {
        lastX = width;
        window.mascot.topBar('width', width);
      }
    },
  };
  window.mascot.topBar?.('hello');
})();
