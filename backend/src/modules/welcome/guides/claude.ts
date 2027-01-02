import * as Config from '../../../config/config.ts';
import { Accounts } from '../../accounts/index.ts';
import { signedInAccount } from '../brains.ts';
import { HERE } from '../here.ts';
import { runProgram } from '../programs.ts';
import { rememberBrain } from '../repository.ts';
import type { Guide, Plan } from '../types.ts';
import { wait } from '../../../lib/wait.ts';

const INSTALL = 'curl -fsSL https://claude.ai/install.sh | bash';
const INSTALL_TIME = 10 * 60_000;
const SECONDS_TO_CONFIRM = 4;

async function installClaude() {
  if (!Config.claudeBin())
    await runProgram('/bin/bash', ['-c', `set -o pipefail; ${INSTALL}`], INSTALL_TIME).catch(() => {});
  if (!Config.claudeBin())
    throw new Error('Claude Code could not be installed. Choose “I will do it” to see the steps.');
}

const isSigningIn = async (id: string) => (await Accounts.list()).signingIn.includes(id);

async function signIn(guide: Guide) {
  const id = Accounts.add();
  guide.onStop(() => Accounts.cancelSignIn(id));
  for (;;) {
    await guide.you({ until: async () => !(await isSigningIn(id)) });
    for (let second = 0; second < SECONDS_TO_CONFIRM && (await isSigningIn(id)); second++) await wait(1000);
    const account = await signedInAccount();
    if (account) return account;
    if (!(await isSigningIn(id)))
      throw new Error('That sign in did not finish. Press Try again to open the page once more.');
    guide.warn('Claude has not confirmed it yet. Finish on the page that opened.');
  }
}

export const claude: Plan = {
  auto: [`Get Claude Code on ${HERE}`, { you: 'Sign in on the page that opens', btn: 'I have signed in' }],
  hand: ['Paste this into Terminal', 'Type claude and sign in', 'Come back here'],
  cmd: INSTALL,
  note: 'Needs a paid Claude plan.',
  async run(guide) {
    await installClaude();
    const found = await signedInAccount();
    guide.step(1);
    const account = found || (await signIn(guide));
    if (account.current) Config.set({ agentMode: 'claude' });
    else await Accounts.select(account.id);
    rememberBrain('claude');
  },
};
