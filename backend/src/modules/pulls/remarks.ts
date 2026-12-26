import type { PullRemark } from '../../../../shared/pullWatch.ts';
import type { GitHubRemark, PullReading } from './types.ts';

const MOST_REMARKS = 3;
const LONGEST = 280;
const MOST_READ = 2000;
const WITHOUT_WORDS: Record<string, string> = {
  APPROVED: 'Approved it.',
  CHANGES_REQUESTED: 'Asked for changes.',
};

const TAGS =
  /<\/?(a|b|br|code|details|div|em|h[1-6]|hr|i|img|kbd|li|ol|p|pre|span|strong|sub|summary|sup|table|tbody|td|th|thead|tr|ul)(\s[^<>]{0,500})?\/?>/gi;

function plain(body: string) {
  const words = body
    .slice(0, MOST_READ)
    .replace(/<!--[^]*?(-->|$)/g, '')
    .replace(/```[^]*?(```|$)/g, ' (code) ')
    .replace(/!\[[^\][]{0,300}\]\([^()\s]{0,600}\)/g, ' (picture) ')
    .replace(/\[([^\][]{1,300})\]\([^()\s]{0,600}\)/g, '$1')
    .replace(/^[ \t]{0,3}>.*$/gm, '')
    .replace(/^[ \t]{0,3}#{1,6} /gm, '')
    .replace(TAGS, '')
    .replace(/\*\*([^*\n]{1,500})\*\*/g, '$1')
    .replace(/`([^`\n]{1,500})`/g, '$1')
    .replace(/(?<![\w])_([^_\n]{1,500})_(?![\w])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  return words.length > LONGEST ? `${words.slice(0, LONGEST).trimEnd()}…` : words;
}

const timeOf = ({ submitted_at, created_at }: GitHubRemark) =>
  Date.parse(submitted_at ?? created_at ?? '') || 0;

function remarkFrom(kind: string, found: GitHubRemark, viewer: string): PullRemark | null {
  const text = plain(found.body ?? '') || WITHOUT_WORDS[found.state ?? ''];
  if (!text || !found.user || found.user.type === 'Bot') return null;
  return {
    id: `${kind}${found.id}`,
    who: found.user.login,
    picture: found.user.avatar_url,
    isYou: found.user.login === viewer,
    at: timeOf(found),
    text,
  };
}

export function latestRemarks({ comments, reviews, codeComments, viewer }: PullReading) {
  const kindOf = (kind: string) => (found: GitHubRemark) => ({ kind, found });
  const newestFirst = [
    ...comments.map(kindOf('c')),
    ...reviews.map(kindOf('r')),
    ...codeComments.map(kindOf('l')),
  ].sort((one, other) => timeOf(other.found) - timeOf(one.found));
  const latest: PullRemark[] = [];
  for (const { kind, found } of newestFirst) {
    const remark = remarkFrom(kind, found, viewer);
    if (remark) latest.unshift(remark);
    if (latest.length === MOST_REMARKS) break;
  }
  return latest;
}

export function askedForChanges({ reviews }: PullReading) {
  const verdicts = new Map<string, string>();
  for (const { user, state } of reviews)
    if (user && ['APPROVED', 'CHANGES_REQUESTED', 'DISMISSED'].includes(state ?? ''))
      verdicts.set(user.login, state!);
  return [...verdicts].filter(([, state]) => state === 'CHANGES_REQUESTED').map(([who]) => who);
}
