import fs from 'node:fs';
import * as Config from '../../config/config.ts';
import { forgetKey, readKey } from './accountKeys.ts';
import { signOut } from './askClaude.ts';
import { copyChats } from './chats.ts';
import {
  currentFolder,
  currentId,
  DEFAULT,
  folderOf,
  isUsable,
  makeFolder,
  removeFolder,
  signedInHere,
} from './folders.ts';
import { accountFor } from './inUse.ts';
import {
  allBots,
  botOf,
  forgetKeyAccount,
  forgetLabel,
  isKey,
  keyAccounts,
  saveAccounts,
} from './repository.ts';
import { forgetStatus, statusOf } from './status.ts';

async function mustWork(id: string) {
  if (isKey(id)) {
    if (!readKey(id)) throw new Error('That key is missing from the Keychain');
    return;
  }
  const { loggedIn } = await statusOf(id);
  if (!loggedIn) throw new Error('That account is not signed in');
}

export async function select(id: string) {
  if (id !== DEFAULT && !signedInHere().includes(id) && !isKey(id)) throw new Error('Unknown account');
  await mustWork(id);
  if (isKey(id)) makeFolder(id);
  const from = currentFolder();
  const to = folderOf(id);
  const copied = copyChats(from, to);
  Config.set({ claudeConfigDir: to || '', agentMode: 'claude', subscriptionKind: 'local' });
  return { copied };
}

export async function setBot(agentId: string, id?: string) {
  const bot = botOf(agentId);
  if (!bot) throw new Error('No such bot');
  if (id) {
    if (!isUsable(id)) throw new Error('Unknown account');
    await mustWork(id);
  }
  const from = folderOf(accountFor(agentId));
  bot.account = id && id !== currentId() ? id : undefined;
  const to = folderOf(accountFor(agentId));
  if (to) fs.mkdirSync(to, { recursive: true });
  copyChats(from, to, agentId);
  saveAccounts();
}

function removeKey(id: string) {
  forgetKey(id);
  forgetKeyAccount(id);
  forgetLabel(id);
  saveAccounts();
  removeFolder(id);
}
async function removePlan(id: string) {
  if (!signedInHere().includes(id)) throw new Error('Only accounts added in Brok can be removed here');
  await signOut(id);
  removeFolder(id);
  forgetStatus(id);
  forgetLabel(id);
  saveAccounts();
}
export async function remove(id: string) {
  if (currentId() === id) throw new Error('Switch the bots to another account first');
  for (const bot of allBots()) if (bot.account === id) delete bot.account;
  if (isKey(id)) removeKey(id);
  else await removePlan(id);
}
export function dropKey(key: string) {
  for (const { id } of [...keyAccounts()]) if (key && readKey(id) === key && id !== currentId()) remove(id);
}
