import type { FetchMessageObject } from 'imapflow';
import { cleanAddress } from './accounts.ts';
import { sourceFromAppleMail } from './appleMail.ts';
import { withInbox, withSpam } from './imap.ts';
import { SPAM_MARK } from './recent.ts';
import { accounts } from './repository.ts';

function splitId(id: unknown) {
  const text = String(id);
  const colon = text.lastIndexOf(':');
  const address = cleanAddress(text.slice(0, colon));
  const account = accounts().find(known => known.address === address);
  if (!account || colon < 0) throw new Error('Unknown email id. Use an id from read_email.');
  return { account, key: text.slice(colon + 1) };
}

export async function sourceOf(id: unknown) {
  const { account, key } = splitId(id);
  if (account.route === 'mail') return { account, source: await sourceFromAppleMail(key) };
  const isSpam = key.startsWith(SPAM_MARK);
  const uid = key.slice(isSpam ? SPAM_MARK.length : 0);
  const source = await (isSpam ? withSpam : withInbox)(account, async client => {
    const message = await client.fetchOne(uid, { source: true }, { uid: true });
    return (message as FetchMessageObject | undefined)?.source;
  });
  if (!source) throw new Error(`That email is no longer in the ${isSpam ? 'spam folder' : 'inbox'}.`);
  return { account, source };
}
