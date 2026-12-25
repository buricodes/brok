import nodemailer from 'nodemailer';
import { oneLine } from './compose.ts';
import { readPassword, rememberOutgoingServer } from './repository.ts';
import { outgoingServers, TLS_PORT } from './smtpServers.ts';
import type { ImapAccount, MailServer, SmtpFault } from './types.ts';

const CONNECT_MS = 10_000;
const SILENCE_MS = 60_000;
const REASON_LENGTH = 200;
const BEFORE_THE_LETTER = /^(CONN|EHLO|HELO|STARTTLS|AUTH|MAIL FROM|RCPT TO)/;
const HANDING_OVER = /^DATA\b/i;

export class Unsure extends Error {}

interface Letter {
  envelope: { from: string; to: string[] };
  raw: Buffer;
}
interface Sender {
  address: string;
  password: string;
  isTest: boolean;
}

function testServer(): MailServer | null {
  const [host, port] = process.env.BROK_SMTP?.split(':') || [];
  return host === undefined ? null : [host, Number(port)];
}

function loggerThatHears(onHandingOver: () => void) {
  const quiet = () => {};
  const debug = (_entry: unknown, line?: unknown) => {
    if (HANDING_OVER.test(String(line))) onHandingOver();
  };
  return { trace: quiet, debug, info: quiet, warn: quiet, error: quiet, fatal: quiet };
}

function stopUnlessNeverHandedOver(fault: SmtpFault, address: string, wasHandedOver: boolean) {
  if (fault.code === 'EAUTH' && fault.responseCode)
    throw new Error(
      `The mail server for ${address} refused the password. Connect the account again, then send.`,
    );
  if (fault.responseCode) {
    const reason = oneLine(fault.response).slice(0, REASON_LENGTH);
    throw new Error(`The mail server did not take it: ${reason}`);
  }
  if (wasHandedOver || !BEFORE_THE_LETTER.test(fault.command || ''))
    throw new Unsure(
      'The connection dropped while it was going out, so Brok cannot tell if it arrived. Look in your Sent folder before you send it again.',
    );
}

async function sendThrough([host, port]: MailServer, sender: Sender, letter: Letter) {
  const { address, password, isTest } = sender;
  let wasHandedOver = false;
  const transport = nodemailer.createTransport({
    transactionLog: true,
    logger: loggerThatHears(() => {
      wasHandedOver = true;
    }),
    host,
    port,
    secure: port === TLS_PORT,
    requireTLS: !isTest && port !== TLS_PORT,
    ignoreTLS: isTest,
    auth: { user: address, pass: password },
    connectionTimeout: CONNECT_MS,
    greetingTimeout: CONNECT_MS,
    socketTimeout: SILENCE_MS,
  });
  try {
    return await transport.sendMail(letter);
  } catch (error) {
    stopUnlessNeverHandedOver(error as SmtpFault, address, wasHandedOver);
    return null;
  } finally {
    transport.close();
  }
}

export async function sendLetter(account: ImapAccount, letter: Letter) {
  const test = testServer();
  const servers = test ? [test] : await outgoingServers(account);
  const password = readPassword(account.address);
  const sender = { address: account.address, password, isTest: !!test };
  for (const server of servers) {
    const answer = await sendThrough(server, sender, letter);
    if (!answer) continue;
    if (!test && !account.smtp) rememberOutgoingServer(account, server);
    return answer;
  }
  throw new Error(
    servers.length === 1
      ? 'Brok could not reach the mail server. Check your internet connection and try again.'
      : `Brok could not find the outgoing mail server for ${account.address}. Keep it in Drafts and send it from your mail app.`,
  );
}
