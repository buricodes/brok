import { db } from './store.mjs';
import * as Routines from './routines.mjs';
import * as Email from './email.mjs';
import * as When from './when.mjs';
import { quickJson } from './judge.mjs';

const own = id => {
  const r = db.routines[String(id || '')];
  if (!r) throw new Error('That routine is not there any more.');
  return r;
};
const line = (t, n) =>
  String(t || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, n);
export const OPS = {
  'routine-hold': x => Routines.holdMove(own(x.id).id, String(x.do || '')),
  'routine-try': async x => {
    const accounts = Email.accounts().map(a => a.address);
    if (!accounts.length) return { accounts, list: [], when: null, knows: false };
    return {
      accounts,
      ...(await Routines.tryWhen({
        when: x.when,
        account: accounts.includes(x.account) ? x.account : undefined,
      })),
    };
  },
  'routine-when': x => {
    const r = own(x.id);
    return Routines.look(Routines.update(r.id, { when: x.when || {} }));
  },
  'routine-words': async x => {
    const text = line(x.text, 500);
    if (!text) throw new Error('Say when it should start.');
    const names = Object.values(db.agents)
      .filter(a => a.kind !== 2)
      .map(a => a.name);
    const r = await quickJson(
      `A user describes a routine that starts when an email arrives. Turn it into fields. Answer only with JSON:
{"ok":true,"from":[],"known":false,"file":false,"about":[],"does":"","bot":""}
from: email addresses, domains, or names of senders. known: true when they say people they know or have written to. file: true only when an attachment is needed. about: words that must be in the subject or text, any one of them is enough, include close synonyms, at most 6, none when any subject is fine. does: what the Bot should do with the email, in third person with a small first letter and no full stop, as in "saves the file and tells me the amount". bot: one of ${JSON.stringify(names)} only when they name it. ok: false when the text is not about emails at all.
Their words: ${JSON.stringify(text)}`,
      30_000,
    );
    if (!r) throw new Error('Brok could not read that just now. Click the pink words instead.');
    if (r.ok === false)
      throw new Error(
        'That does not sound like something that starts with an email. Try “when an invoice comes in from the landlord”.',
      );
    return {
      when: When.clean(r),
      does: line(r.does, 200),
      bot: Object.values(db.agents).find(a => a.name === r.bot && a.kind !== 2)?.id || '',
    };
  },
  'routine-make': x => {
    const a = db.agents[String(x.agentId || '')];
    const does = line(x.does, 300);
    const when = When.clean(x.when);
    if (!a || a.kind === 2) throw new Error('No such Bot');
    if (!does) throw new Error('Say what the Bot should do.');
    const account = Email.accounts()
      .map(e => e.address)
      .find(e => e === x.account);
    const name =
      line(x.name, 60) ||
      (when?.about
        ? `Emails about ${when.about[0]}`
        : when?.from
          ? `Emails from ${when.from[0]}`
          : when?.file
            ? 'Emails with a file'
            : 'New emails');
    const r = Routines.create(a.id, {
      name,
      schedule: account ? `@email ${account}` : '@email',
      when,
      prompt: `For each new email listed above, do this. The user described it as: ${a.name} ${does}.\nOpen the email with open_email when you need all of it. If you write a reply, use draft_email so the user can check it, never send anything yourself. Tell the user the result with notify_user in one or two plain sentences.`,
    });
    return { id: r.id, name: r.name };
  },
  'routine-remove': x => {
    Routines.remove(own(x.id).id);
    return { ok: true };
  },
};
