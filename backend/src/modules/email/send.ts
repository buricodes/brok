import { sendingAccount } from './accounts.ts';
import { writeInAppleMail } from './appleMail.ts';
import { compose, oneLine, people, prepare } from './compose.ts';
import { draftsFolder, sentFolder, withFolder, withImap } from './imap.ts';
import { sendLetter, Unsure } from './smtp.ts';
import type { DraftRequest, ImapAccount, PreparedMail } from './types.ts';

const KEEPS_ITS_OWN_COPY = /gmail\.com$/;
const COPY_AFTER_MS = 4000;

const addressesIn = (line?: string) =>
  people(line)
    .map(({ address }) => address)
    .join(',');
const writeInMail = (mail: PreparedMail, isSent: boolean) =>
  writeInAppleMail(
    { ...mail, to: addressesIn(mail.to), cc: addressesIn(mail.cc), bcc: addressesIn(mail.bcc) },
    oneLine(mail.subject),
    isSent,
  );

export async function keep(mail: PreparedMail) {
  const account = sendingAccount(mail.from);
  if (account.route === 'mail') {
    await writeInMail(mail, false);
    return { where: 'mail' };
  }
  const letter = await compose(mail, { showsBcc: true });
  return withImap(account, async client => {
    const folder = await draftsFolder(client);
    if (!folder) throw new Error('No Drafts folder found on this account.');
    await client.append(folder.path, letter, ['\\Draft', '\\Seen']);
    return { where: folder.name };
  });
}

async function keepCopyInSent(account: ImapAccount, letter: Buffer, messageId: string) {
  if (KEEPS_ITS_OWN_COPY.test(account.host)) return;
  await new Promise(resolve => setTimeout(resolve, COPY_AFTER_MS));
  await withImap(account, async client => {
    const folder = await sentFolder(client);
    if (!folder) return;
    const search = () => client.search({ header: { 'message-id': messageId } }, { uid: true });
    const found = (await withFolder(client, folder.path, search)) as number[] | undefined;
    if (!found?.length) await client.append(folder.path, letter, ['\\Seen']);
  });
}

async function sendWithAppleMail(mail: PreparedMail) {
  try {
    await writeInMail(mail, true);
  } catch (error) {
    if ((error as Error).message !== 'timeout') throw error;
    throw new Unsure(
      'Mail took too long to answer, so Brok cannot tell if it went out. Look in Mail before you send it again.',
    );
  }
}

export async function sendNow(mail: PreparedMail & { messageId: string }) {
  const account = sendingAccount(mail.from);
  const recipients = [...people(mail.to, true), ...people(mail.cc), ...people(mail.bcc)].map(
    ({ address }) => address,
  );
  if (account.route === 'mail') {
    await sendWithAppleMail(mail);
    return { refused: [] };
  }
  const raw = await compose(mail);
  const envelope = { from: account.address, to: [...new Set(recipients)] };
  const answer = await sendLetter(account, { envelope, raw });
  keepCopyInSent(account, raw, mail.messageId).catch(() => {});
  return { refused: answer.rejected || [] };
}

export async function draft(request: DraftRequest) {
  const mail = await prepare(request);
  const { where } = await keep(mail);
  if (where === 'mail')
    return `Draft opened in Apple Mail from ${mail.from}. It goes out only if the user presses Send there.`;
  return `Draft saved to the ${where} folder of ${mail.from} (to ${mail.to}, "${mail.subject}"). It shows up in their mail app on every device and goes out only if they send it.`;
}
