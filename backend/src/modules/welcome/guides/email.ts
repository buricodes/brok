import * as Platform from '../../../lib/platform.ts';
import * as Email from '../../email/index.ts';
import type { Guide, Plan } from '../types.ts';

type Mailbox = Awaited<ReturnType<typeof Email.lookUp>>;

const isInMail = async (address: string) => (await Email.throughMail(address)).connected;

async function askForMailbox(guide: Guide): Promise<Mailbox> {
  let mailbox: Mailbox | undefined;
  await guide.saved(0, async address => {
    mailbox = await Email.lookUp(address);
  });
  return mailbox!;
}

async function connectThroughMail({ name, address }: Mailbox, guide: Guide) {
  if (!Platform.MAC) throw new Error(`${name} needs Apple Mail, so it only connects on a Mac.`);
  if (await isInMail(address)) return;
  guide.steps([
    'Type your email address',
    'Open Internet Accounts for you',
    { you: `Add ${address} there, then open the Mail app once`, btn: 'I have added it' },
    'Find it in Mail',
  ]);
  guide.step(2);
  for (;;) {
    await guide.you({});
    if (await isInMail(address)) return;
    guide.warn('It is not in the Mail app yet. Open Mail once so it can download your messages.');
  }
}

export const email: Plan = {
  auto: [
    { you: 'Type your email address', btn: 'Next', text: 'Email address' },
    'Open the right page for it',
    { you: 'Make an app password there and paste it here', btn: 'Connect', key: 'App password' },
    'Test the connection',
  ],
  hand: [
    "Make an app password in your email account's security settings",
    'Type your address and paste it here',
  ],
  address: true,
  key: 'App password',
  note: 'Nothing is ever sent for you.',
  async run(guide) {
    const mailbox = await askForMailbox(guide);
    if (mailbox.viaMail) {
      await connectThroughMail(mailbox, guide);
      return;
    }
    if (mailbox.page) Platform.open(mailbox.page);
    const connect = (password: string) => Email.signIn(mailbox.address, { password });
    await guide.saved(2, connect, { help: mailbox.steps });
  },
  async save(password, { address }) {
    const mailbox = await Email.lookUp(address);
    if (mailbox.viaMail)
      throw new Error(`${mailbox.name} connects through the Mail app. Choose “Let Brok do it”.`);
    await Email.signIn(mailbox.address, { password });
  },
};
