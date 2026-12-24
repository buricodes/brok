import * as Logins from './logins.mjs';

const LOCAL = process.env.BROK_LOGIN_LOCAL === '1';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const HOSTED = [
  'github.io',
  'gitlab.io',
  'vercel.app',
  'netlify.app',
  'pages.dev',
  'workers.dev',
  'web.app',
  'firebaseapp.com',
  'herokuapp.com',
  'blogspot.com',
  'wordpress.com',
  'myshopify.com',
  'cloudfront.net',
  'amazonaws.com',
  'azurewebsites.net',
  'windows.net',
  'onrender.com',
  'fly.dev',
  'glitch.me',
  'repl.co',
  'replit.app',
  'surge.sh',
  'ngrok.io',
  'ngrok.app',
  'ngrok-free.app',
  'trycloudflare.com',
  'weebly.com',
  'wixsite.com',
  'webflow.io',
  'notion.site',
  'carrd.co',
  'square.site',
  'googleusercontent.com',
  'appspot.com',
  'run.app',
  'r2.dev',
  'translate.goog',
  'framer.app',
  'framer.website',
  'lovable.app',
  'streamlit.app',
  'hf.space',
];
const SECOND =
  /^(co|com|org|net|gov|gob|gouv|ac|edu|or|ne|go|gv|mil|sch|ltd|plc|me|nhs|police|id|in|info|web|nom|art|asn|blog|firm|gen|ind|res)$/;

export function siteOf(raw) {
  let u;
  try {
    u = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${String(raw).trim()}`);
  } catch {
    return '';
  }
  if (u.protocol !== 'https:' && !(LOCAL && u.protocol === 'http:')) return '';
  const host = u.hostname.toLowerCase().replace(/\.$/, '');
  if (/^(localhost|[\d.]+|\[.*\])$/.test(host)) return LOCAL ? host : '';
  const parts = host.split('.');
  if (parts.length < 2 || parts.some(p => !p)) return '';
  if (HOSTED.includes(host)) return '';
  if (HOSTED.some(h => host.endsWith('.' + h))) return host;
  const deep = parts.length > 2 && parts.at(-1).length === 2 && SECOND.test(parts.at(-2));
  if (parts.length === 2 && parts[1].length === 2 && /^(co|com|org|net|gov|ac|edu)$/.test(parts[0]))
    return '';
  return parts.slice(deep ? -3 : -2).join('.');
}

export class Tab {
  constructor(ws, page) {
    this.ws = ws;
    this.page = page;
    this.n = 0;
    this.wait = new Map();
  }
  static async open(port, page, { isBrowser = false } = {}) {
    const ws = new WebSocket(
      String(page.webSocketDebuggerUrl).replace(/^ws:\/\/[^/]+/, `ws://127.0.0.1:${port}`),
    );
    const tab = new Tab(ws, page);
    await new Promise((res, rej) => {
      const t = setTimeout(() => rej(new Error('The Bot’s browser did not answer.')), 8000);
      ws.onopen = () => {
        clearTimeout(t);
        res();
      };
      ws.onerror = () => {
        clearTimeout(t);
        rej(new Error('The Bot’s browser did not answer.'));
      };
    });
    ws.onmessage = e => {
      const m = JSON.parse(e.data);
      const w = tab.wait.get(m.id);
      if (m.method) return void tab.onEvent?.(m.method, m.params);
      if (!w) return;
      tab.wait.delete(m.id);
      m.error ? w.rej(new Error(m.error.message)) : w.res(m.result);
    };
    ws.onclose = () => {
      for (const w of tab.wait.values()) w.rej(new Error('The Bot’s browser was closed.'));
      tab.wait.clear();
    };
    if (!isBrowser) await tab.send('Page.enable');
    return tab;
  }
  send(method, params = {}) {
    const id = ++this.n;
    return new Promise((res, rej) => {
      const t = setTimeout(() => {
        this.wait.delete(id);
        rej(new Error('The Bot’s browser did not answer.'));
      }, 10_000);
      this.wait.set(id, {
        res: v => {
          clearTimeout(t);
          res(v);
        },
        rej: e => {
          clearTimeout(t);
          rej(e);
        },
      });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async frame() {
    return (await this.send('Page.getFrameTree')).frameTree.frame;
  }
  async run(fn, ...args) {
    const f = await this.frame();
    const { executionContextId } = await this.send('Page.createIsolatedWorld', {
      frameId: f.id,
      worldName: 'brok',
    });
    const r = await this.send('Runtime.evaluate', {
      contextId: executionContextId,
      returnByValue: true,
      awaitPromise: true,
      expression: `(${IN_PAGE})();(${fn})(${args.map(a => JSON.stringify(a)).join(',')})`,
    });
    if (r.exceptionDetails) throw new Error('The page changed while Brok was reading it.');
    return { url: f.url, value: r.result.value };
  }
  async key(key, code) {
    const k = { key, code: key, windowsVirtualKeyCode: code, nativeVirtualKeyCode: code };
    await this.send('Input.dispatchKeyEvent', {
      type: 'keyDown',
      ...k,
      text: key === 'Enter' ? '\r' : undefined,
    });
    await this.send('Input.dispatchKeyEvent', { type: 'keyUp', ...k });
  }
  close() {
    this.ws.close();
  }
}

const IN_PAGE = String(() => {
  if (globalThis.brokLook) return;
  const all = (root, out = []) => {
    for (const el of root.querySelectorAll('*')) {
      if (el.matches('input,button,[role=button]')) out.push(el);
      if (el.shadowRoot) all(el.shadowRoot, out);
    }
    return out;
  };
  const seen = el => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return (
      r.width > 8 &&
      r.height > 8 &&
      s.visibility !== 'hidden' &&
      s.display !== 'none' &&
      Number(s.opacity) > 0.05 &&
      !el.disabled &&
      !el.readOnly &&
      el.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) !== false
    );
  };
  const about = el =>
    [
      el.autocomplete,
      el.name,
      el.id,
      el.placeholder,
      el.getAttribute('aria-label'),
      el.labels?.[0]?.textContent,
    ]
      .join(' ')
      .toLowerCase();
  globalThis.brokLook = () => {
    const els = all(document).filter(seen);
    const inputs = els.filter(e => e.tagName === 'INPUT');
    const pass = inputs.filter(i => i.type === 'password');
    const texts = inputs.filter(i => ['text', 'email', 'tel', ''].includes(i.type));
    const p = pass[0];
    const form = p?.form;
    const code = texts
      .concat(pass)
      .find(i =>
        /one-time-code|\b(otp|2fa|totp|mfa)\b|verification code|security code|auth(entication)? code/.test(
          about(i),
        ),
      );
    const named = i =>
      (/\b(username|email)\b/.test(i.autocomplete) ? 4 : 0) +
      (i.type === 'email' ? 3 : 0) +
      (/user|e-?mail|login|account|identifier|phone/.test(about(i)) ? 2 : 0) -
      (/search|query|newsletter|coupon|\bq\b/.test(about(i)) ? 5 : 0);
    const pool = p
      ? texts.filter(i => i.form === form && i.compareDocumentPosition(p) & 4)
      : texts.filter(i => named(i) > 0);
    const user = pool.sort((a, b) => named(b) - named(a))[0] || null;
    const go = els
      .filter(e => e.tagName === 'BUTTON' || e.getAttribute('role') === 'button' || e.type === 'submit')
      .filter(b => {
        const f = (p || user)?.form;
        return f ? b.form === f : true;
      });
    const press =
      go.find(b =>
        /^(sign ?in|log ?in|continue|next|submit|anmelden|einloggen|weiter|connexion|se connecter|suivant)\b/i.test(
          (b.value || b.textContent || b.getAttribute('aria-label') || '').trim(),
        ),
      ) ||
      go.find(b => b.type === 'submit') ||
      null;
    return {
      user,
      pass: p || null,
      many: pass.length > 1,
      fresh: !!p && /new-password/.test(p.autocomplete),
      code: !p && !!code,
      press,
    };
  };
  globalThis.brokAt = () => {
    let a = document.activeElement;
    while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement;
    return a;
  };
}).replace(/^\(\) => /, 'function () ');

const what = tab =>
  tab.run(() => {
    const l = brokLook();
    return {
      user: !!l.user,
      pass: !!l.pass,
      many: l.many,
      fresh: l.fresh,
      code: l.code,
      title: document.title,
    };
  });

async function pages(port) {
  const list = await (
    await fetch(`http://127.0.0.1:${port}/json/list`, { signal: AbortSignal.timeout(5000) })
  ).json();
  return list.filter(t => t.type === 'page' && /^https?:/.test(t.url));
}
async function find(port, site) {
  let best = null;
  for (const p of (await pages(port)).slice(0, 8)) {
    const at = siteOf(p.url);
    if (!at || (site && at !== site)) continue;
    const tab = await Tab.open(port, p).catch(() => null);
    if (!tab) continue;
    try {
      const { url, value } = await what(tab);
      if ((value.pass || value.user) && siteOf(url) === at) {
        const hit = { id: p.id, site: at, host: new URL(url).hostname, ...value };
        if (value.pass) return hit;
        best ??= hit;
      }
    } catch {
    } finally {
      tab.close();
    }
  }
  return best;
}
export async function look(port, site = '') {
  const hit = await find(port, site);
  if (!hit)
    throw new Error(
      `There is no sign in page open in your browser${site ? ` for ${site}` : ''}. Open the website's own sign in page (it must start with https), then call sign_in again.`,
    );
  if (hit.many || hit.fresh)
    throw new Error(
      'That page is for making an account or changing a password, not for signing in. Open the sign in page, or use request_takeover.',
    );
  return hit;
}
export const picture = port => Logins.shot(port).catch(() => null);

const until = async (ms, fn) => {
  const end = Date.now() + ms;
  let v;
  do {
    v = await fn().catch(() => null);
    if (v) return v;
    await sleep(300);
  } while (Date.now() < end);
  return null;
};

export async function type(port, page, site, { user, pass }) {
  const p = (await pages(port)).find(x => x.id === page);
  if (!p) throw new Error('The sign in page was closed.');
  const tab = await Tab.open(port, p);
  let typed = false;
  const here = async () => {
    const f = await tab.frame();
    if (siteOf(f.url) !== site)
      throw Object.assign(
        new Error(`The page moved to another website, so Brok did not type anything there.`),
        { moved: true },
      );
  };
  const put = async (which, text) => {
    await here();
    const { value } = await tab.run(w => {
      const el = brokLook()[w];
      if (!el) return false;
      el.focus();
      el.select?.();
      return brokAt() === el;
    }, which);
    if (!value) throw new Error('Brok could not reach the field on that page.');
    await here();
    if (which === 'pass') typed = true;
    await tab.send('Input.insertText', { text });
    const { value: ok } = await tab.run(
      (w, n) => {
        const el = brokLook()[w];
        return !!el && el.value.length === n;
      },
      which,
      text.length,
    );
    if (!ok) throw new Error('The page did not take what Brok typed.');
  };
  const enter = async was => {
    await tab.key('Enter', 13);
    const moved = await until(2500, async () => {
      const w = (await what(tab)).value;
      return !w[was] || null;
    });
    if (!moved) {
      await here();
      await tab
        .run(() => {
          brokLook().press?.click();
        })
        .catch(() => {});
    }
  };
  try {
    await tab.send('Page.bringToFront');
    await here();
    await tab.send('Page.reload');
    await sleep(400);
    let at = await until(15_000, async () => {
      const w = (await what(tab)).value;
      return w.pass || w.user ? w : null;
    });
    if (!at) throw new Error('The sign in fields did not come back after loading the page again.');
    if (!at.pass) {
      await put('user', user);
      await enter('user');
      at = await until(12_000, async () => {
        await here();
        const w = (await what(tab)).value;
        return w.pass || w.code ? w : null;
      });
      if (!at?.pass) return { state: at?.code ? 'code' : 'stay' };
      await sleep(300);
    } else if (at.user) await put('user', user);
    at = (await what(tab)).value;
    if (at.many || at.fresh)
      throw new Error('That page is for making an account, so Brok did not type the password.');
    await put('pass', pass);
    await enter('pass');
    const gone = await until(9000, async () => {
      const w = (await what(tab)).value;
      return w.pass ? null : w;
    });
    if (!gone) return { state: 'stay' };
    await sleep(900);
    const last = (await until(4000, async () => (await what(tab)).value)) || {};
    return { state: last.code ? 'code' : last.pass ? 'stay' : 'in' };
  } finally {
    if (typed)
      await tab
        .run(() => {
          const el = brokLook().pass;
          if (el?.value) {
            Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, '');
            el.dispatchEvent(new Event('input', { bubbles: true }));
          }
        })
        .catch(() => {});
    tab.close();
  }
}
