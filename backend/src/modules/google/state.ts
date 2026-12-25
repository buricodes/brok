import { client } from './account/client.ts';
import { isPicking } from './account/signIn.ts';
import { isSignedIn } from './account/tokens.ts';
import { isReachable } from './access.ts';
import { linkOf } from './kinds.ts';
import { justAdded, pickFault, refreshFiles } from './picking.ts';
import { allFiles, isSignedOut, nameOfBot, newestFirst, onlyBots } from './repository.ts';
import type { GoogleFile } from './types.ts';

const shownAccount = (email: string) => ({ email, out: isSignedOut(email) || !isSignedIn(email) });
const shownFile = (file: GoogleFile) => ({
  id: file.id,
  kind: file.kind,
  name: file.name,
  account: file.account,
  bots: onlyBots(file.bots),
  mode: file.mode,
  made: file.made ? nameOfBot(file.made) : '',
  editedAt: file.editedAt || 0,
  changedAt: file.changedAt || 0,
  changedBy: file.changedBy ? nameOfBot(file.changedBy) : '',
  gone: !!file.gone || !isReachable(file),
  link: linkOf(file),
});

export function state() {
  if (allFiles().length) refreshFiles().catch(() => {});
  const accounts = [...new Set(allFiles().map(file => file.account))];
  return {
    ready: !!client(),
    wait: isPicking(),
    fault: pickFault(),
    added: justAdded(),
    accounts: accounts.map(shownAccount),
    files: newestFirst().map(shownFile),
  };
}
