import * as Config from '../../config/config.ts';
import { accountWithKey, keepKey, readKey, storeKey } from './accountKeys.ts';
import { currentId, DEFAULT, folderOf, isUsable, signedInHere } from './folders.ts';
import { botOf, isKey, keyAccounts, saveAccounts } from './repository.ts';

type Environment = Record<string, string>;

const keyFor = (id: string): Environment => {
  const key = isKey(id) && readKey(id);
  return key ? { ANTHROPIC_API_KEY: key } : {};
};
export const giveKeyToBots = () => Config.setEnvExtra(() => keyFor(currentId()));

export function accountFor(agentId: string) {
  const account = botOf(agentId)?.account;
  return account && isUsable(account) ? account : currentId();
}
export function envFor(agentId: string, account?: string): Environment {
  const id = account || accountFor(agentId);
  const folder = folderOf(id);
  return { ...(folder ? { CLAUDE_CONFIG_DIR: folder } : {}), ...keyFor(id) };
}
export const planAccount = () => [currentId(), DEFAULT, ...signedInHere()].find(id => !isKey(id))!;

export const accountForKey = (key: string) => accountWithKey(key)?.id || keepKey(key);
export function usesKey(agentId: string, key: string) {
  const id = accountFor(agentId);
  return !!key && isKey(id) && readKey(id) === key;
}
export function swapKey(from: string, to: string) {
  for (const account of keyAccounts())
    if (from && from !== to && readKey(account.id) === from) {
      storeKey(account.id, to);
      account.last4 = to.slice(-4);
    }
  saveAccounts();
}
