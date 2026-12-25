import type { Trick } from '@shared/askCards.ts';

const SOURCES: Record<string, string> = { site: 'A page', email: 'An email', message: 'A message' };

function sourceOf({ kind, from }: Trick) {
  if (kind === 'app') return `Something in ${from || 'an app'}`;
  return Object.hasOwn(SOURCES, kind) ? SOURCES[kind] : 'Something on the screen';
}

export const titleOf = (trick: Trick, botName: string) =>
  `${sourceOf(trick)} tried to give ${botName} orders`;

export function noteOf({ status, cut, host }: Trick, botName: string) {
  if (status === 'blocked') return `No Bot will open ${host} again.`;
  if (status === 'ok') return `${botName} may read it. It still takes no orders from it.`;
  const what = cut
    ? `Brok took this part out before ${botName} read it.`
    : `Brok told ${botName} not to follow it.`;
  return `${what} ${botName} carries on with its work.`;
}
