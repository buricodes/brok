import * as Config from '../../config/config.ts';
import { readKey } from './accountKeys.ts';
import { currentId, DEFAULT, LEGACY, planIds } from './folders.ts';
import { keyAccounts, labelOf, limitOf, spentToday } from './repository.ts';
import { signingIn } from './signIn.ts';
import { statusOf } from './status.ts';
import type { AccountRow, KeyAccount } from './types.ts';

const kindOf = (id: string) => (id === DEFAULT || id === LEGACY ? id : 'brok');

async function planRow(id: string, current: string): Promise<AccountRow> {
  return {
    id,
    current: id === current,
    label: labelOf(id) || null,
    usdToday: spentToday(id),
    limit: limitOf(id) || null,
    kind: kindOf(id),
    status: await statusOf(id),
  };
}
const keyRow = ({ id, label, last4 }: KeyAccount, current: string): AccountRow => ({
  id,
  current: id === current,
  label: labelOf(id) || label || null,
  usdToday: spentToday(id),
  limit: limitOf(id) || null,
  kind: 'key',
  last4,
  status: { loggedIn: !!readKey(id), method: 'API key' },
});

export async function list() {
  const current = currentId();
  const plans = await Promise.all(planIds().map(id => planRow(id, current)));
  return {
    accounts: [...plans, ...keyAccounts().map(account => keyRow(account, current))],
    mode: Config.mode(),
    plan: Config.get().subscriptionKind || 'local',
    signingIn: signingIn(),
  };
}

function shortName({ id, kind, label, last4, status }: AccountRow) {
  const given = labelOf(id);
  if (given) return given;
  if (kind === 'key') return label || `key ${last4}`;
  if (status.email) return status.email.split('@')[0];
  return id === DEFAULT ? 'this Mac' : 'Claude';
}
function longName(row: AccountRow) {
  if (row.kind === 'key') return `API key ${row.label ? row.label + ' ' : ''}ending ${row.last4}`;
  return `Subscription, ${row.status.email || shortName(row)}`;
}
export async function choices() {
  const { accounts } = await list();
  return accounts
    .filter(({ status }) => status.loggedIn)
    .map(row => ({ id: row.id, current: row.current, short: shortName(row), name: longName(row) }));
}
