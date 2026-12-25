import { Forms } from '../approvals/index.ts';
import * as Platform from '../../lib/platform.ts';
import { cleanAddress } from './accounts.ts';
import { findInAppleMail } from './appleMail.ts';
import { connectWithPassword } from './passwordSignIn.ts';
import { providerOf } from './providers.ts';
import { remember } from './remember.ts';
import { accounts, removeAccount, removePassword } from './repository.ts';
import type { Credentials, Provider } from './types.ts';

const ADDRESS = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const INTERNET_ACCOUNTS = 'x-apple.systempreferences:com.apple.Internet-Accounts-Settings.extension';
const APP_PASSWORD_WHY =
  'Why: an app password is a separate key made only for Brok. Your real password stays private, it only opens your mail, and you can delete it any time on the same page to cut Brok off.';

const appleMailSteps = (kind: string) => [
  `Open System Settings > Internet Accounts (I have opened it) and add the ${kind} account.`,
  'Sign in the way your company or provider asks, and make sure Mail is switched on for it.',
  'Open the Mail app once so it downloads the inbox, then tell me it is done.',
];
const numbered = (steps: string[]) => steps.map((step, index) => `${index + 1}. ${step}`);

function checkedAddress(given: unknown) {
  const address = cleanAddress(given);
  if (!ADDRESS.test(address)) throw new Error('That does not look like an email address.');
  return address;
}

async function connectThroughAppleMail(address: string, provider: Provider) {
  const found = await findInAppleMail(address);
  if (found) {
    remember({ address, provider: provider.name, route: 'mail', mailId: found.id });
    return `Connected ${address} through Apple Mail. Brok reads it from Mail on this Mac; nothing is stored by Brok.`;
  }
  Platform.open(INTERNET_ACCOUNTS);
  const steps = provider.steps || appleMailSteps(provider.mailKind || provider.name);
  return [
    `${address} is not in Apple Mail yet. ${provider.why || ''}`.trim(),
    'Tell the user these steps in short, friendly words:',
    ...numbered(steps),
    `When they say it is done, call connect_email again for ${address}.`,
  ].join('\n');
}

function passwordForm(address: string, { page, askHost, steps }: Provider) {
  const password = {
    id: 'password',
    label: page ? 'App password' : 'Password',
    type: 'password',
    required: true,
  };
  const server = {
    id: 'server',
    label: 'Incoming mail server (optional)',
    type: 'text',
    placeholder: 'imap.example.com',
  };
  return {
    title: `Connect ${address}`,
    instruction: [...(page ? [APP_PASSWORD_WHY] : []), ...numbered(steps!)].join('\n'),
    fields: askHost ? [password, server] : [password],
  } as Parameters<typeof Forms.ask>[1];
}

export async function connect(agentId: string, given: { address?: string; via?: string }) {
  const address = checkedAddress(given.address);
  const provider = await providerOf(address);
  if (given.via === 'apple_mail' || provider.route === 'mail')
    return connectThroughAppleMail(address, provider);
  if (provider.page) Platform.open(provider.page);
  let credentials = null as Credentials | null;
  const answer = await Forms.ask(agentId, passwordForm(address, provider), {
    onValues: (values: Credentials) => {
      credentials = values;
    },
  });
  if (!credentials?.password)
    return `The user did not finish connecting ${address} ${answer}. If they could not make an app password, offer Apple Mail (connect_email with via "apple_mail").`;
  return connectWithPassword(address, provider, credentials).catch(
    (error: Error) => `Not connected. ${error.message}`,
  );
}

export async function lookUp(given: unknown) {
  const address = checkedAddress(given);
  const provider = await providerOf(address);
  return {
    address,
    name: provider.name,
    page: provider.page || '',
    viaMail: provider.route === 'mail',
    steps: (provider.steps || []).map(step => step.replace('the secure box', 'the box')),
  };
}

export async function throughMail(address: string) {
  const said = await connectThroughAppleMail(address, await providerOf(address));
  return { connected: said.startsWith('Connected') };
}

function inWindowWords(message: string) {
  if (message.startsWith('Could not reach'))
    return 'Brok could not reach the mail server for that address. Ask Brok in the chat to connect it, and it will help you find the right one.';
  return message.replace(/ ?\(call connect_email[^)]*\)/, '');
}
export async function signIn(address: string, credentials: Credentials) {
  const provider = await providerOf(address);
  try {
    return await connectWithPassword(address, provider, credentials);
  } catch (error) {
    throw new Error(inWindowWords((error as Error).message));
  }
}

export function disconnect(given: { address?: string }) {
  const address = cleanAddress(given.address);
  const wasConnected = accounts().some(account => account.address === address);
  removeAccount(address);
  removePassword(address);
  return wasConnected
    ? `Disconnected ${address} and removed its password from the Keychain.`
    : `${address} was not connected.`;
}
