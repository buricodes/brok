import type { PullWatch } from '../../../../shared/pullWatch.ts';
import { db } from '../../lib/store.ts';
import { Attention } from '../approvals/index.ts';
import { pullLink } from '../links/index.ts';
import { changeWatch, findWatch, isOver, openWatches } from './card.ts';
import { everyFile, mainChange } from './code.ts';
import { mergePull, readPull } from './github.ts';
import { latestRemarks } from './remarks.ts';
import { STILL_CHECKING, standingOf } from './standing.ts';
import type { PullReading } from './types.ts';

const LOOK_MS = Number(process.env.BROK_PULL_LOOK) || 2 * 60_000;
const WITHOUT_ACCOUNT_LOOKS = 10;
const NO_ANSWER = 'GitHub does not answer. Brok keeps trying.';
const NEW_CODE = 'Something new was added to it. Look it over, then press again.';
const reading = new Map<string, Promise<void>>();
let looks = 0;
let tellBot: (agentId: string, words: string) => void = () => {};
export const setTell = (tell: typeof tellBot) => (tellBot = tell);

export function linkTo(address: string) {
  const link = pullLink(address);
  if (!link) throw new Error('Pass the link of a pull request on GitHub.');
  return link;
}

export function watchFrom(found: PullReading, link: ReturnType<typeof linkTo>, file: string) {
  return {
    link: link.link,
    repo: `${link.owner}/${link.repository}`,
    number: Number(link.number),
    title: found.pull.title.slice(0, 200),
    head: found.pull.head.sha,
    ...mainChange(found.files, file),
    remarks: latestRemarks(found),
    fileCount: found.pull.changed_files,
    ...standingOf(found),
    fault: undefined,
    hasNoAccount: !found.viewer,
  };
}

function tellNews(agentId: string, before: PullWatch, after: Omit<PullWatch, 'id'>) {
  const name = `${after.repo} #${after.number}`;
  const alert = (title: string) =>
    Attention.pushAlert({
      kind: 'info',
      botId: agentId,
      botName: db.agents[agentId]?.name,
      title,
      message: after.title,
    });
  if (after.stage === 'merged' || after.stage === 'closed') {
    alert(after.stage === 'merged' ? 'It is merged' : 'It was closed without merging');
    tellBot(agentId, `The pull request ${name} is ${after.stage}. You no longer watch it.`);
    return;
  }
  if (after.stage === 'ready' && before.toldHead !== after.head) {
    changeWatch(agentId, before.id, { toldHead: after.head });
    alert('Ready for you to merge');
    Attention.needs(agentId);
  }
  const known = new Set(before.remarks.map(({ id }) => id));
  const lastSeen = before.remarks.at(-1)?.at ?? 0;
  const fresh = after.remarks.filter(({ id, isYou, at }) => !known.has(id) && !isYou && at >= lastSeen);
  if (fresh.length)
    tellBot(
      agentId,
      `There are ${fresh.length} new comments on the pull request ${name}. Read them with gh if the user asks about it.`,
    );
}

async function look(agentId: string, before: PullWatch, isAfterMerge: boolean) {
  const link = linkTo(before.link);
  const found = await readPull(link);
  if (!found.viewer && !before.hasNoAccount) throw new Error(NO_ANSWER);
  const after = watchFrom(found, link, before.file);
  const latest = findWatch(agentId, before.id);
  if (isOver(latest) || (latest.stage === 'merging' && !isAfterMerge)) return;
  const isUndecided = after.note === STILL_CHECKING && after.head === latest.head && !isAfterMerge;
  if (isUndecided) Object.assign(after, { stage: latest.stage, note: latest.note });
  const hasNewCode = latest.hasNewCode || (!!latest.head && latest.head !== after.head);
  changeWatch(agentId, before.id, { ...after, hasNewCode });
  tellNews(agentId, latest, after);
}

function lookAgain(agentId: string, before: PullWatch, isAfterMerge = false) {
  const running = reading.get(before.id);
  if (running) return running;
  const looking = look(agentId, before, isAfterMerge)
    .catch(() => {
      const stage = isAfterMerge ? { stage: 'waiting' as const, note: 'Checking it' } : {};
      changeWatch(agentId, before.id, { ...stage, fault: NO_ANSWER });
    })
    .finally(() => reading.delete(before.id));
  reading.set(before.id, looking);
  return looking;
}

export async function lookAtAll() {
  looks += 1;
  for (const { agentId, watch } of openWatches()) {
    const isRare = watch.hasNoAccount && looks % WITHOUT_ACCOUNT_LOOKS !== 0;
    if (!isRare) await lookAgain(agentId, watch);
  }
}

export async function filesOf(agentId: string, id: string) {
  const watch = findWatch(agentId, id);
  const link = linkTo(watch.link);
  const found = await readPull(link);
  const { head, lines, file, fileCount, title } = watchFrom(found, link, watch.file);
  if (!isOver(findWatch(agentId, id)))
    changeWatch(agentId, id, { head, lines, file, fileCount, title, hasNewCode: false });
  return { ...everyFile(found.files, fileCount), head };
}

async function mergeNow(watch: PullWatch, head: string) {
  const link = linkTo(watch.link);
  const found = await readPull(link);
  if (found.pull.merged) return;
  if (found.pull.head.sha !== head) throw new Error(NEW_CODE);
  const { stage, note } = standingOf(found);
  if (stage !== 'ready') throw new Error(`It cannot be merged now. ${note}.`);
  await mergePull(link, head, found.repository).catch(async () => {
    const { pull } = await readPull(link);
    if (!pull.merged) throw new Error('GitHub did not merge it. Open it on GitHub to see why.');
  });
}

export async function merge(agentId: string, id: string, head: string) {
  const watch = findWatch(agentId, id);
  if (watch.stage !== 'ready') throw new Error('It is not ready to be merged.');
  if (watch.hasNewCode) throw new Error(NEW_CODE);
  changeWatch(agentId, id, { stage: 'merging' });
  try {
    await mergeNow(watch, head);
  } finally {
    await reading.get(id);
    await lookAgain(agentId, watch, true);
  }
}

export function startFollowing() {
  for (const { agentId, watch } of openWatches())
    if (watch.stage === 'merging') changeWatch(agentId, watch.id, { stage: 'waiting', note: 'Checking it' });
  setInterval(() => void lookAtAll(), LOOK_MS).unref();
}
