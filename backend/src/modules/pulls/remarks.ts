import type { PullRemark } from '../../../../shared/pullWatch.ts';
import type { GitHubRemark, PullReading } from './types.ts';

const MOST_REMARKS = 3;
const LONGEST = 280;
const WITHOUT_WORDS: Record<string, string> = {
  APPROVED: 'Approved it.',
  CHANGES_REQUESTED: 'Asked for changes.',
};

function plain(text: string) {
  const words = text
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/```[\s\S]*?(```|$)/g, ' (code) ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' (picture) ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^\s*>.*$/gm, '')
    .replace(/<[^>]+>/g, '')
    .replace(/[*_`#]{1,3}(?=\S)|(?<=\S)[*_`]{1,3}/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return words.length > LONGEST ? `${words.slice(0, LONGEST).trimEnd()}…` : words;
}

const timeOf = ({ submitted_at, created_at }: GitHubRemark) => Date.parse(submitted_at ?? created_at ?? '');

function remarkFrom(kind: string, found: GitHubRemark, viewer: string): PullRemark | null {
  const text = plain(found.body ?? '') || WITHOUT_WORDS[found.state ?? ''];
  if (!text || !found.user || found.user.type === 'Bot') return null;
  return {
    id: `${kind}${found.id}`,
    who: found.user.login,
    picture: found.user.avatar_url,
    isYou: found.user.login === viewer,
    at: timeOf(found) || 0,
    text,
  };
}

export function latestRemarks({ comments, reviews, codeComments, viewer }: PullReading) {
  return [
    ...comments.map(found => remarkFrom('c', found, viewer)),
    ...reviews.map(found => remarkFrom('r', found, viewer)),
    ...codeComments.map(found => remarkFrom('l', found, viewer)),
  ]
    .filter(remark => remark !== null)
    .sort((one, other) => one.at - other.at)
    .slice(-MOST_REMARKS);
}

export function askedForChanges({ reviews }: PullReading) {
  const verdicts = new Map<string, string>();
  for (const { user, state } of reviews)
    if (user && ['APPROVED', 'CHANGES_REQUESTED', 'DISMISSED'].includes(state ?? ''))
      verdicts.set(user.login, state!);
  return [...verdicts].filter(([, state]) => state === 'CHANGES_REQUESTED').map(([who]) => who);
}
