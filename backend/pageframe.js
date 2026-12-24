(() => {
  const B = window.__brok;
  const say = (type, x) => (port ? port.postMessage({ type, ...x }) : queue.push({ type, ...x }));
  const queue = [];
  const subs = [];
  let port = null;
  let mode = false;
  delete window.__brok;
  for (const k of ['RTCPeerConnection', 'webkitRTCPeerConnection', 'RTCDataChannel'])
    try {
      Object.defineProperty(window, k, { value: undefined });
    } catch {}
  document.currentScript.remove();
  const copy = v => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
  window.brok = Object.freeze({
    data: name => copy(B.data[name]?.value),
    at: name => B.data[name]?.at || 0,
    error: name => B.data[name]?.error || '',
    onData: f => {
      if (typeof f === 'function') {
        subs.push(f);
        run(f);
      }
    },
    refresh: () => say('refresh'),
    ask: text => say('ask', { text: String(text || '').slice(0, 2000) }),
    load: (k, or) => (k in B.state ? copy(B.state[k]) : or),
    save: (k, v) => {
      B.state[String(k)] = copy(v);
      say('save', { key: String(k), value: copy(v) });
    },
  });
  const run = f => {
    try {
      f(name => window.brok.data(name));
    } catch (e) {
      fail(e);
    }
  };
  const fail = e => {
    const t = String(e?.stack || e?.message || e).slice(0, 600);
    console.error(t);
    say('error', { text: t });
  };
  addEventListener('error', e => {
    if (e.message) say('error', { text: `${e.message} (line ${e.lineno})` });
  });
  addEventListener('unhandledrejection', e => fail(e.reason));
  const kids = n => [...n.parentElement.children].filter(c => c.localName === n.localName);
  const pathOf = n => {
    const p = [];
    for (; n && n !== document.body; n = n.parentElement) {
      if (n.id && document.getElementById(n.id) === n) {
        p.unshift('#' + n.id);
        break;
      }
      const k = kids(n);
      p.unshift(n.localName + (k.length > 1 ? `:${k.indexOf(n) + 1}` : ''));
    }
    return p.join('>') || 'body';
  };
  const words = n =>
    (n.innerText || n.getAttribute('aria-label') || n.getAttribute('alt') || '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 90);
  const box = n => {
    const r = n.getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height };
  };
  let hot = null;
  let pins = [];
  let layer = null;
  function draw() {
    if (!layer) return;
    const mk = (n, cls, label) => {
      const r = box(n);
      return r.w
        ? `<i class="${cls}" style="transform:translate(${r.x - 4}px,${r.y - 4}px);width:${r.w + 8}px;height:${r.h + 8}px">${label ? `<b>${label}</b>` : ''}</i>`
        : '';
    };
    layer.innerHTML =
      `<style>i{position:fixed;left:0;top:0;border-radius:9px;box-shadow:0 0 0 2px #ff2d96;pointer-events:none}i.h{box-shadow:0 0 0 1.5px #ff7fbf;background:#ff2d9614}b{position:absolute;right:-9px;top:-9px;min-width:20px;height:20px;border-radius:10px;background:#ff2d96;color:#fff;font:600 11.5px/20px system-ui;text-align:center}</style>` +
      pins.map(p => (p.n.isConnected ? mk(p.n, 'p', p.no) : '')).join('') +
      (mode && hot && !pins.some(p => p.n === hot) ? mk(hot, 'h') : '');
  }
  const pick = e => {
    let n = e.composedPath()[0];
    if (!(n instanceof Element)) n = n?.parentElement;
    n = n?.closest('svg') || n;
    return n && n !== document.documentElement ? n : document.body;
  };
  const live = f => e => {
    if (mode) {
      e.preventDefault();
      e.stopImmediatePropagation();
      f?.(e);
    }
  };
  addEventListener(
    'pointermove',
    e => {
      if (mode) {
        const h = pick(e);
        if (h !== hot) {
          hot = h;
          draw();
        }
      }
    },
    true,
  );
  addEventListener(
    'scroll',
    () => {
      draw();
      say('scroll', { y: scrollY });
    },
    { capture: true, passive: true },
  );
  addEventListener('resize', draw);
  for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'dblclick', 'submit'])
    addEventListener(t, live(), true);
  addEventListener(
    'click',
    live(e => {
      const h = pick(e);
      window.__pick = h;
      say('pick', { path: pathOf(h), text: words(h), tag: h.localName, box: box(h) });
    }),
    true,
  );
  addEventListener('click', e => {
    const a = e.target.closest?.('a[href]');
    if (!a) return;
    const h = a.getAttribute('href');
    if (h.startsWith('#')) {
      e.preventDefault();
      document.getElementById(h.slice(1))?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    e.preventDefault();
    say('link', { url: a.href });
  });
  addEventListener('submit', e => e.preventDefault());
  addEventListener('keydown', e => {
    if (e.key === 'Escape') say('esc');
  });
  addEventListener('message', e => {
    if (port || e.source !== parent || e.data?.brok !== B.key || !e.ports[0]) return;
    port = e.ports[0];
    port.onmessage = ({ data: m }) => {
      if (m.type === 'data') {
        B.data = m.data;
        subs.forEach(run);
        draw();
      }
      if (m.type === 'mode') {
        mode = m.on;
        hot = null;
        document.documentElement.style.cursor = mode ? 'crosshair' : '';
        if (!layer && mode) {
          const h = document.createElement('div');
          h.style.cssText = 'position:fixed;inset:0;z-index:2147483647;pointer-events:none';
          document.documentElement.append(h);
          layer = h.attachShadow({ mode: 'closed' });
        }
        draw();
      }
      if (m.type === 'pin') {
        if (window.__pick) pins.push({ n: window.__pick, no: m.no });
        draw();
      }
      if (m.type === 'pins') {
        pins = pins.filter(p => m.keep.includes(p.no)).map(p => ({ ...p, no: m.keep.indexOf(p.no) + 1 }));
        draw();
      }
      if (m.type === 'top') scrollTo(0, m.y);
    };
    queue.splice(0).forEach(m => port.postMessage(m));
  });
  addEventListener('load', () => say('ready', { h: document.documentElement.scrollHeight }));
})();
