import fs from 'node:fs';
import path from 'node:path';
import { db, save, now, rid } from './store.mjs';
import * as Transcript from './transcript.mjs';
import * as Attention from './attention.mjs';
import * as BotComputer from './box.mjs';
import * as TypeLogin from './typelogin.mjs';
import { UPLOADS } from './files.mjs';
import { vault } from './vault.mjs';

const VAULT = vault('signins.enc', 'Brok Sign ins');
const asks = new Map();
const busy = new Set();
const wrong = new Map();
let computer = async agentId => (await BotComputer.ensure(agentId))?.cdp;
export const setComputer = fn => {
  computer = fn;
};
export const typing = agentId => busy.has(agentId);
export const borrow = (agentId, on) => (on ? busy.add(agentId) : busy.delete(agentId));

const all = () => (db.signins ??= []);
const nameOf = id => db.agents[id]?.name || 'Brok';
const changed = () => Transcript.emitStateChanged('', ['signins']);
const bots = list => [...new Set(list || [])].filter(b => db.agents[b] && db.agents[b].kind !== 2);
const BRAND = {
  github: 'GitHub',
  gitlab: 'GitLab',
  paypal: 'PayPal',
  linkedin: 'LinkedIn',
  youtube: 'YouTube',
  ebay: 'eBay',
  x: 'X',
  openai: 'OpenAI',
};
const title = site => {
  const w = site.split('.')[0].replace(/[-_]+/g, ' ');
  return BRAND[w] || w.charAt(0).toUpperCase() + w.slice(1);
};
const need = id => {
  const l = all().find(x => x.id === id);
  if (!l) throw new Error('That login is not here any more.');
  return l;
};

export const state = () => ({
  logins: all()
    .map(l => ({
      id: l.id,
      site: l.site,
      name: l.name,
      user: l.user,
      bots: l.bots.filter(b => db.agents[b]),
      ask: l.ask,
      at: l.at,
      usedAt: l.usedAt || 0,
    }))
    .sort((a, b) => a.name.localeCompare(b.name) || a.user.localeCompare(b.user)),
});

function clean({ user, pass }) {
  const u = String(user || '').trim();
  const p = String(pass || '');
  if (!u) throw new Error('Enter the name or email you sign in with.');
  if (!p) throw new Error('Enter the password.');
  if (u.length > 320 || p.length > 1000 || /[\r\n\0]/.test(u + p))
    throw new Error('That does not look like a name and password.');
  return { u, p };
}
export function add(x) {
  const site = TypeLogin.siteOf(String(x.site || ''));
  const { u, p } = clean(x);
  if (!site) throw new Error('Enter the website, such as example.com.');
  const old = all().find(l => l.site === site && l.user.toLowerCase() === u.toLowerCase());
  const id = old?.id || rid('log_');
  VAULT.write(id, { pass: p });
  if (old) old.bots = bots([...old.bots, ...(x.bots || [])]);
  else all().push({ id, site, name: title(site), user: u, bots: bots(x.bots), ask: true, at: now() });
  save();
  changed();
  return need(id);
}
export function remove(id) {
  const l = need(id);
  VAULT.remove(id);
  db.signins = all().filter(x => x !== l);
  save();
  changed();
}
export function forgetBot(agentId) {
  for (const l of all()) l.bots = l.bots.filter(b => b !== agentId);
  save();
}

const fits = site =>
  all()
    .filter(l => l.site === site)
    .sort((a, b) => (b.usedAt || 0) - (a.usedAt || 0));
const brief = l => ({ id: l.id, user: l.user, used: l.usedAt || 0, at: l.at });
const put = (w, patch) => {
  Object.assign(w.ask, patch);
  Transcript.update(w.agentId, w.row, { message: { type: 'login-ask', ask: { ...w.ask } } });
};

function keep(id, jpg) {
  if (!jpg) return '';
  const dir = path.join(UPLOADS, 'signins');
  const file = path.join(dir, `${id}-${now()}.jpg`);
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  fs.writeFileSync(file, jpg, { mode: 0o600 });
  return file;
}
function end(w, status, answer) {
  asks.delete(w.id);
  Attention.removePending(w.id);
  put(w, { status, fault: '' });
  w.resolve(answer);
}

async function go(w, l) {
  const secret = VAULT.read(l.id)?.pass;
  if (!secret) {
    remove(l.id);
    return put(w, {
      status: 'ask',
      options: fits(w.site).map(brief),
      fault: 'Brok could not open that password any more. Type it again.',
    });
  }
  put(w, { status: 'typing', fault: '', user: l.user });
  busy.add(w.agentId);
  let r;
  try {
    r = await TypeLogin.type(w.port, w.page, w.site, { user: l.user, pass: secret });
  } catch (e) {
    r = { state: 'fail', text: e.message };
  } finally {
    busy.delete(w.agentId);
  }
  const open = asks.has(w.id) || w.auto;
  if (!open) return;
  if (r.state === 'in' || r.state === 'code') {
    wrong.delete(l.id);
    l.usedAt = now();
    save();
    changed();
    const shot = keep(w.id, await TypeLogin.picture(w.port));
    if (shot) put(w, { shot });
    return end(
      w,
      r.state,
      r.state === 'in'
        ? `Brok signed you in at ${w.site} as ${l.user}. Look at the page to check, then carry on. The browser may offer to save the password: leave that alone.`
        : `Brok typed the login for ${w.site}, and now the page wants a code. Leave it open and call request_takeover so the user can type the code.`,
    );
  }
  if (r.state === 'stay') wrong.set(l.id, (wrong.get(l.id) || 0) + 1);
  const fault =
    r.state === 'stay'
      ? 'The page did not let Brok in. The password may be out of date, or the page wants something more.'
      : r.text;
  if (w.auto) {
    w.auto = false;
    asks.set(w.id, w);
    pend(w);
  }
  const next = await TypeLogin.look(w.port, w.site).catch(() => null);
  if (next) w.page = next.id;
  put(w, { status: 'ask', fault, options: fits(w.site).map(brief), pick: l.id });
}
const pend = w =>
  Attention.addPending({
    id: w.id,
    botId: w.agentId,
    botName: nameOf(w.agentId),
    kind: 'login',
    summary: w.ask.why || `It wants to sign in at ${w.ask.name}.`,
    said: `Hey, ${nameOf(w.agentId)} would like to sign in at ${w.ask.name}. You can say yes in its chat.`,
  });

export async function signIn(agentId, x) {
  if (busy.has(agentId)) throw new Error('Brok is already typing a login for you. Wait for it.');
  const port = await computer(agentId);
  if (!port) throw new Error('Your computer is not running, so there is no sign in page to use.');
  const at = await TypeLogin.look(port, x.site ? TypeLogin.siteOf(String(x.site)) : '');
  const known = fits(at.site);
  for (const w of [...asks.values()])
    if (w.agentId === agentId) end(w, 'gone', 'Replaced by a newer request.');
  const free = known.find(l => !l.ask && l.bots.includes(agentId) && !(wrong.get(l.id) >= 2));
  const id = rid('sin_');
  const mine = known.find(l => l.bots.includes(agentId)) || known[0];
  const ask = {
    status: free ? 'typing' : 'ask',
    site: at.site,
    host: at.host,
    name: known[0]?.name || title(at.site),
    why: String(x.why || '')
      .trim()
      .slice(0, 240),
    options: known.map(brief),
    pick: (free || mine)?.id || '',
    shot: free ? '' : keep(id, await TypeLogin.picture(port)),
    fault: '',
    auto: !!free,
  };
  const row = Transcript.append(agentId, {
    id,
    kind: 'send-message',
    message: { type: 'login-ask', ask: { ...ask } },
  });
  return new Promise(resolve => {
    const w = { id, agentId, row, ask, resolve, port, page: at.id, site: at.site, auto: !!free };
    if (free) return void go(w, free);
    asks.set(id, w);
    pend(w);
  });
}
export function cancel(agentId) {
  for (const w of [...asks.values()]) if (w.agentId === agentId) end(w, 'gone', 'No longer needed.');
}

async function reply(x) {
  const w = asks.get(String(x.id));
  if (!w) throw new Error('This request is no longer open.');
  if (x.act === 'no')
    return end(
      w,
      'no',
      `The user does not want you to sign in at ${w.site} now. Do not ask again for this job and do not look for another way in. Say in one short line how you carry on without it.`,
    );
  if (w.ask.status === 'typing') return;
  if (x.act !== 'go' && x.act !== 'always') return;
  const l = x.pass
    ? add({ site: w.site, user: x.user, pass: x.pass, bots: [w.agentId] })
    : need(String(x.pick));
  if (l.site !== w.site) throw new Error('That login belongs to another website.');
  if (x.act === 'always') {
    l.bots = bots([...l.bots, w.agentId]);
    l.ask = false;
    save();
    changed();
    put(w, { always: true });
  }
  wrong.delete(l.id);
  go(w, l).catch(e => put(w, { status: 'ask', fault: e.message }));
}

export const promptNote = agentId => {
  const mine = all().filter(l => l.bots.includes(agentId));
  return `When a website in your browser needs a login, open its own sign in page and call sign_in. Brok types the user's saved login into the page, or asks the user for it. You are never given the password, so do not ask for one, look for one or try to read the field.${mine.length ? ` Saved for you: ${[...new Set(mine.map(l => l.site))].join(', ')}.` : ''}`;
};
export const TOOLS = [
  {
    name: 'sign_in',
    description:
      'Sign in to a website that is open in your browser. First open its own sign in page, then call this. Brok types a login the user saved, or asks the user in this chat, and you carry on in the same turn. You never see the password. Do not use your browser while this runs. For a code, a captcha or a payment use request_takeover instead.',
    inputSchema: {
      type: 'object',
      required: ['why'],
      properties: {
        why: {
          type: 'string',
          description:
            'One plain sentence for the user: what you need there, for example "I need your November tickets for the travel sheet."',
        },
        site: {
          type: 'string',
          description: 'The website, only if you have more than one sign in page open',
        },
      },
    },
    run: signIn,
  },
];
export const OPS = {
  signins: () => state(),
  'signin-add': x => {
    add({ ...x, bots: x.bots || [] });
    return state();
  },
  'signin-remove': x => {
    remove(String(x.id));
    return state();
  },
  'signin-bots': x => {
    const l = need(String(x.id));
    l.bots = bots(x.bots);
    save();
    changed();
    return state();
  },
  'signin-ask': x => {
    const l = need(String(x.id));
    l.ask = !!x.ask;
    save();
    changed();
    return state();
  },
  'signin-pass': x => {
    const l = need(String(x.id));
    const { p } = clean({ user: l.user, pass: x.pass });
    VAULT.write(l.id, { pass: p });
    wrong.delete(l.id);
    changed();
    return state();
  },
  'signin-reply': reply,
};

for (const [agentId, rows] of Object.entries(db.transcripts || {}))
  for (const row of rows) {
    const m = row.body.message;
    if (m?.type === 'login-ask' && ['ask', 'typing'].includes(m.ask?.status))
      Transcript.update(agentId, row, { message: { ...m, ask: { ...m.ask, status: 'gone' } } });
  }
