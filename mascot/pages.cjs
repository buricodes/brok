const net = require('node:net');

const W = 1120;
const H = 700;
const LOAD_MS = 25_000;
const IDLE_MS = 45_000;
const LOCAL_OK = !!process.env.BROK_WATCH_LOCAL;
const closed = new net.BlockList();
for (const [a, n] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['224.0.0.0', 3],
])
  closed.addSubnet(a, n, 'ipv4');
for (const [a, n] of [
  ['::', 127],
  ['fc00::', 7],
  ['fe80::', 10],
  ['ff00::', 8],
  ['64:ff9b::', 96],
  ['2002::', 16],
])
  closed.addSubnet(a, n, 'ipv6');
const inside = ip => {
  const m = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
  return m
    ? closed.check(m[1], 'ipv4')
    : /^::ffff:/i.test(ip) || closed.check(ip, net.isIPv6(ip) ? 'ipv6' : 'ipv4');
};
const wait = ms => new Promise(r => setTimeout(r, ms));

const READ = (path, parts, wanted, sig, wasNumber) => `(() => {
  const HIDDEN = new Set(['script','style','noscript','template','svg','head','iframe','object','canvas','select']), INLINE = new Set(['a','abbr','b','bdi','bdo','cite','code','data','del','em','font','i','ins','kbd','label','mark','q','s','small','span','strong','sub','sup','time','u','var','wbr']);
  const tag = n => n.nodeName.toLowerCase(), tidy = t => t.replace(/[\\u200b-\\u200d\\u2060\\ufeff\\u00ad]/g, '').split('\\n').map(l => l.replace(/\\s+/g, ' ').trim()).filter(Boolean).join('\\n');
  const raw = n => { if (n.nodeType === 3) return n.data.replace(/\\s+/g, ' '); if (n.nodeType !== 1 || HIDDEN.has(tag(n)) || n.hasAttribute('hidden') || /display:\\s*none/i.test(n.getAttribute('style') || '')) return ''; if (tag(n) === 'br') return '\\n'; const t = [...n.childNodes].map(raw).join(''); return INLINE.has(tag(n)) ? t : '\\n' + t + '\\n'; };
  const at = p => { if (!p) return document.body; const [head, ...steps] = p.split('>'); let n = head === 'body' ? document.body : document.getElementById(decodeURIComponent(head.slice(1))); for (const s of steps) { if (!n) return null; const [t, i] = s.split(':'); n = [...n.children].filter(c => tag(c) === t)[+i - 1] || null; } return n; };
  const pathOf = n => { const st = []; for (; n; n = n.parentElement) { const id = n.id; if (typeof id === 'string' && id && id.length < 60 && !/\\d{3,}|[:\\s]/.test(id) && document.getElementById(id) === n) return ['#' + encodeURIComponent(id), ...st].join('>'); if (n === document.body) return ['body', ...st].join('>'); st.unshift(tag(n) + ':' + ([...n.parentElement.children].filter(c => tag(c) === tag(n)).indexOf(n) + 1)); } return ''; };
  const out = { url: location.href, title: ((document.querySelector('meta[property="og:title"]') || {}).content || document.title || '').replace(/\\s+/g, ' ').trim().slice(0, 120), password: [...document.querySelectorAll('input[type=password]')].some(i => i.getClientRects().length) };
  const sigOf = n => tag(n) + [...n.classList].sort().map(c => '.' + c).join('') + (n.getAttribute('itemprop') ? '@' + n.getAttribute('itemprop') : '');
  const locate = (p, sig, num) => { const n = at(p); if (!p || !sig || n && sigOf(n) === sig) return n; const like = /[.@]/.test(sig) ? [...document.body.querySelectorAll(sig.split(/[.@]/)[0])].filter(x => sigOf(x) === sig) : []; if (like.length === 1) return like[0]; return n && !like.length && tag(n) === sig.split(/[.@]/)[0] && /\\d/.test(raw(n)) === num ? n : null; };
  let n = locate(${JSON.stringify(path || '')}, ${JSON.stringify(sig || '')}, ${!!wasNumber});
  if (${JSON.stringify(!!parts)}) {
    const all = [], seen = new Set();
    const walk = p => { for (const c of p.children) { if (all.length > 400) return; if (HIDDEN.has(tag(c))) continue; const own = [...c.childNodes].some(x => x.nodeType === 3 && x.data.trim()), t = own ? tidy(raw(c)).replace(/\\n/g, ' ') : ''; if (own && t.length < 300) { if (!seen.has(t) && c.getClientRects().length) { seen.add(t); all.push([c, t]); } } else walk(c); } };
    walk(document.body);
    const want = ${JSON.stringify(
      String(wanted || '')
        .replace(/\s+/g, ' ')
        .trim()
        .toLowerCase(),
    )}, hit = want && (all.find(([, t]) => t.toLowerCase() === want) || all.filter(([, t]) => t.toLowerCase().includes(want)).sort((a, b) => a[1].length - b[1].length)[0] || all.find(([, t]) => t.length > 3 && want.includes(t.toLowerCase())));
    if (hit) n = hit[0];
    if (n && n !== document.body) n.scrollIntoView({ block: 'center', behavior: 'instant' }); else scrollTo(0, 0);
    out.sig = hit ? sigOf(hit[0]) : ''; out.part = hit ? pathOf(hit[0]) : ${JSON.stringify(path || '')};
    out.parts = all.map(([c, t]) => { const g = document.createRange(); g.selectNodeContents(c); const r = g.getBoundingClientRect(); return { path: pathOf(c), sig: sigOf(c), text: t, x: r.left / innerWidth, y: r.top / innerHeight, w: r.width / innerWidth, h: r.height / innerHeight }; }).filter(p => p.w > 0 && p.h > 0 && p.x >= -.01 && p.y >= 0 && p.x + p.w <= 1.02 && p.y + p.h <= 1).slice(0, 70);
  }
  out.found = !!n; out.text = n ? tidy(raw(n)).slice(0, 200000) : '';
  return out;
})()`;

module.exports = ({ BrowserWindow, session, app }) => {
  let printing = Promise.resolve();
  let win = null;
  let idle = null;
  let line = Promise.resolve();
  let ready = false;
  let door = null;
  const seen = new Map();
  async function mayOpen(ses, link) {
    let u;
    try {
      u = new URL(link);
    } catch {
      return false;
    }
    if (['data:', 'blob:', 'about:'].includes(u.protocol)) return true;
    if (!['http:', 'https:', 'ws:', 'wss:'].includes(u.protocol)) return false;
    if (LOCAL_OK) return true;
    const host = u.hostname.replace(/^\[|\]$/g, '');
    const old = seen.get(host);
    if (old && Date.now() - old.at < 30_000) return old.ok;
    let ok = false;
    try {
      ok = net.isIP(host)
        ? !inside(host)
        : !(await ses.resolveHost(host)).endpoints.some(e => inside(e.address));
    } catch {
      ok = !net.isIP(host);
    }
    if (seen.size > 500) seen.clear();
    seen.set(host, { ok, at: Date.now() });
    return ok;
  }
  function room() {
    const ses = session.fromPartition('persist:watch');
    if (!ready) {
      ready = true;
      ses.setUserAgent(ses.getUserAgent().replace(/\s(Electron|Brok|brok-mascot)\/[\w.-]+/g, ''));
      ses.webRequest.onBeforeRequest((d, cb) => {
        mayOpen(ses, d.url).then(
          ok => cb({ cancel: !ok }),
          () => cb({ cancel: true }),
        );
      });
      ses.setPermissionRequestHandler((_w, _p, cb) => cb(false));
      ses.setPermissionCheckHandler(() => false);
      ses.on('will-download', e => e.preventDefault());
    }
    return ses;
  }
  const prefs = extra => ({
    session: room(),
    sandbox: true,
    contextIsolation: true,
    nodeIntegration: false,
    spellcheck: false,
    ...extra,
  });
  const quietClose = w => w.webContents.on('will-prevent-unload', e => e.preventDefault());
  function hidden() {
    clearTimeout(idle);
    if (!win || win.isDestroyed()) {
      win = new BrowserWindow({
        width: W,
        height: H,
        show: false,
        frame: false,
        skipTaskbar: true,
        webPreferences: prefs({ offscreen: true, backgroundThrottling: false }),
      });
      win.webContents.setAudioMuted(true);
      win.webContents.setFrameRate(10);
      win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
      quietClose(win);
    }
    return win;
  }
  function load(w, url) {
    return new Promise(res => {
      let status = 0;
      let failed = 0;
      let there = false;
      const c = w.webContents;
      const nav = (_e, to, code) => {
        if (to !== 'about:blank') {
          there = true;
          status = code;
        }
      };
      const stop = () => {
        if (there) done();
      };
      const fail = (_e, code, _d, _u, main) => {
        if (main && code !== -3) {
          failed = code;
          done();
        }
      };
      const done = () => {
        clearTimeout(t);
        c.off('did-navigate', nav);
        c.off('did-fail-load', fail);
        c.off('did-stop-loading', stop);
        res({ status, failed });
      };
      const t = setTimeout(done, LOAD_MS);
      c.on('did-navigate', nav);
      c.on('did-fail-load', fail);
      c.on('did-stop-loading', stop);
      w.loadURL(url).catch(() => {});
    });
  }
  const within = (p, ms) =>
    Promise.race([
      p,
      wait(ms).then(() => {
        throw new Error('slow');
      }),
    ]);
  const drop = () => {
    clearTimeout(idle);
    if (win && !win.isDestroyed()) win.destroy();
    win = null;
  };
  async function read(x) {
    if (!/^https?:/.test(x.url) || !(await mayOpen(room(), x.url))) return { error: 'local' };
    let r = null;
    for (let i = 0; i < 2; i++) {
      r = await within(once(x), 35_000).catch(() => ({ error: 'slow' }));
      if (r.error !== 'slow') break;
      drop();
    }
    return r;
  }
  async function once({ url, path, parts, find, sig, number }) {
    const w = hidden();
    const run = code => within(w.webContents.executeJavaScriptInIsolatedWorld(77, [{ code }]), 6000);
    try {
      const l = await load(w, url);
      if (l.failed)
        return {
          error: [-105, -106, -109, -137].includes(l.failed)
            ? 'offline'
            : l.failed === -20
              ? 'local'
              : 'fail',
        };
      let r = null;
      let last = '';
      for (let i = 0; i < 9; i++) {
        await wait(i ? 700 : 400);
        r = await run(READ(path, false, '', sig, number));
        if (r.found && r.text && r.text === last) break;
        last = r.text;
      }
      if (parts) {
        r = await run(READ(path, true, find, sig, number));
        await wait(350);
        const img = await within(w.webContents.capturePage(), 5000).catch(() => null);
        if (img && !img.isEmpty()) {
          const s = img.getSize();
          r.picture = (s.width > W ? img.resize({ width: W }) : img).toJPEG(82).toString('base64');
        }
      }
      return { ...r, status: l.status };
    } catch {
      return { error: 'slow' };
    } finally {
      if (!w.isDestroyed()) await within(w.loadURL('about:blank'), 2000).catch(drop);
      clearTimeout(idle);
      idle = setTimeout(drop, IDLE_MS);
    }
  }
  function signIn({ url, title }) {
    if (door && !door.isDestroyed()) door.close();
    return new Promise(res => {
      const w = new BrowserWindow({
        width: 980,
        height: 760,
        title: title || 'Sign in',
        backgroundColor: '#ffffff',
        webPreferences: prefs({}),
      });
      door = w;
      quietClose(w);
      w.on('page-title-updated', e => e.preventDefault());
      w.webContents.setWindowOpenHandler(() => ({
        action: 'allow',
        overrideBrowserWindowOptions: { width: 560, height: 720, webPreferences: prefs({}) },
      }));
      w.on('closed', () => {
        if (door === w) door = null;
        room().flushStorageData();
        room()
          .cookies.flushStore()
          .catch(() => {});
        res({ ok: true });
      });
      w.loadURL(url).catch(() => {});
      app.focus({ steal: true });
      w.focus();
    });
  }
  async function check({ url }) {
    const m = /^(http:\/\/127\.0\.0\.1:\d+)\/brok\/app\/page-frame\?/.exec(url);
    if (!m) return { error: 'local' };
    const ses = session.fromPartition('page-check');
    const errors = [];
    ses.webRequest.onBeforeRequest((d, cb) =>
      cb({
        cancel: !(
          d.url === url ||
          d.url.startsWith(`${m[1]}/brok/app/page-image/`) ||
          /^(data|blob):/.test(d.url)
        ),
      }),
    );
    ses.setPermissionRequestHandler((_w, _p, cb) => cb(false));
    const w = new BrowserWindow({
      width: 1000,
      height: 760,
      show: false,
      frame: false,
      skipTaskbar: true,
      webPreferences: {
        session: ses,
        sandbox: true,
        contextIsolation: true,
        offscreen: true,
        backgroundThrottling: false,
      },
    });
    try {
      w.webContents.setAudioMuted(true);
      w.webContents.on('console-message', e => {
        if (e.level === 'error' && errors.length < 12) errors.push(`${e.message}`.slice(0, 400));
      });
      return await within(
        (async () => {
          const l = await load(w, url);
          if (l.failed || l.status >= 400) return { error: 'fail' };
          await wait(1100);
          const img = await within(w.webContents.capturePage(), 5000).catch(() => null);
          w.setContentSize(480, 760);
          await wait(250);
          const wide = await within(
            w.webContents.executeJavaScriptInIsolatedWorld(78, [
              { code: 'document.documentElement.scrollWidth > innerWidth + 2' },
            ]),
            3000,
          ).catch(() => false);
          return {
            errors: [...new Set(errors)],
            wide,
            picture:
              img && !img.isEmpty()
                ? (img.getSize().width > 1000 ? img.resize({ width: 1000 }) : img)
                    .toJPEG(80)
                    .toString('base64')
                : '',
          };
        })(),
        30_000,
      );
    } catch {
      return { error: 'slow' };
    } finally {
      if (!w.isDestroyed()) w.destroy();
    }
  }
  async function save({ url, as, deck, count }) {
    const m = /^(http:\/\/127\.0\.0\.1:\d+)\/brok\/app\/page-frame\?/.exec(url);
    if (!m) return { error: 'local' };
    const ses = session.fromPartition('page-save');
    const pic = deck && as === 'png';
    ses.webRequest.onBeforeRequest((d, cb) =>
      cb({
        cancel: !(
          d.url.startsWith(`${m[1]}/brok/app/page-frame?`) ||
          d.url.startsWith(`${m[1]}/brok/app/page-image/`) ||
          /^(data|blob):/.test(d.url)
        ),
      }),
    );
    ses.setPermissionRequestHandler((_w, _p, cb) => cb(false));
    const w = new BrowserWindow({
      width: pic ? 1920 : 794,
      height: 1080,
      useContentSize: true,
      show: false,
      frame: false,
      skipTaskbar: true,
      enableLargerThanScreen: true,
      webPreferences: {
        session: ses,
        sandbox: true,
        contextIsolation: true,
        offscreen: true,
        backgroundThrottling: false,
      },
    });
    try {
      w.webContents.setAudioMuted(true);
      return await within(
        (async () => {
          const l = await load(w, url);
          if (l.failed || l.status >= 400) return { error: 'fail' };
          await wait(deck ? 300 : 1300);
          if (!pic)
            return {
              files: [
                (
                  await w.webContents.printToPDF({
                    printBackground: true,
                    preferCSSPageSize: true,
                    margins: { top: 0, bottom: 0, left: 0, right: 0 },
                  })
                ).toString('base64'),
              ],
            };
          const files = [];
          for (let i = 0; i < Math.min(count, 40); i++) {
            await w.webContents.executeJavaScriptInIsolatedWorld(79, [
              {
                code: `new Promise(r => { const all = document.querySelectorAll('.dsl'); all.forEach((e, n) => { e.style.display = n === ${i} ? '' : 'none'; }); requestAnimationFrame(() => requestAnimationFrame(r)); })`,
              },
            ]);
            await wait(120);
            const img = await w.webContents.capturePage({ x: 0, y: 0, width: 1920, height: 1080 });
            files.push(img.toPNG().toString('base64'));
          }
          return { files };
        })(),
        80_000,
      );
    } catch {
      return { error: 'slow' };
    } finally {
      if (!w.isDestroyed()) w.destroy();
    }
  }
  return {
    check,
    save: x => {
      const r = printing.then(() => save(x));
      printing = r.catch(() => {});
      return r;
    },
    read: x => {
      const r = line.then(() => read(x));
      line = r.catch(() => {});
      return r;
    },
    signIn: async x =>
      /^https?:/.test(x.url) && (await mayOpen(room(), x.url)) ? signIn(x) : { error: 'local' },
  };
};
