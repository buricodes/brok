import type { Account, PlanMeter } from '@shared/accounts.ts';

const capitalised = (words: string) => words.charAt(0).toUpperCase() + words.slice(1);

export function nameOf({ label, status, kind, last4 }: Account) {
  if (label) return label;
  if (status.email) return status.email;
  if (kind === 'key') return `Anthropic key ending ${last4}`;
  return kind === 'default' ? "This computer's Claude login" : 'Claude account';
}

function payment({ kind, status }: Account) {
  if (kind === 'key') return 'You pay for what is used';
  return status.plan ? `${capitalised(status.plan)} plan` : status.org;
}

function situation({ kind, limit, current }: Account) {
  if (limit) return `out of ${kind === 'key' ? 'credit' : 'usage'} for now`;
  return current ? 'your Bots run on this one' : '';
}

export function noteOf(account: Account) {
  if (!account.status.loggedIn) return 'Not signed in';
  return capitalised([payment(account), situation(account)].filter(Boolean).join(', '));
}

export const weekOf = (meters: PlanMeter[] = []) =>
  meters.find(({ label }) => /week.*all/i.test(label)) ?? meters[0];

export const isWorthShowing = ({ kind, current, label, last4 }: Account, savedKey?: string) =>
  kind !== 'key' || current || !!label || last4 !== savedKey;
