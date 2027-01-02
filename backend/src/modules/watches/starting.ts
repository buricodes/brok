import { now, rid } from '../../lib/store.ts';
import * as Platform from '../../lib/platform.ts';
import * as WebRead from '../webRead/index.ts';
import * as Changes from './changes/index.ts';
import { sayCond } from './conditions.ts';
import { draftOut, refreshCard } from './draftCards.ts';
import { openDraft, refuseWhenFull } from './drafts.ts';
import { read, readQuickly } from './reading/index.ts';
import { saveWatches, watches } from './repository.ts';
import { announce, watchOut } from './shown.ts';
import { lowerFirst, where } from './texts.ts';
import { AGAIN_MS, MINUTE_MS, sayEvery } from './timing.ts';
import { leaveNote } from './wiring.ts';
import type { Seen, Watch, WatchDraft } from './types.ts';
import { wait } from '../../lib/wait.ts';

const MOST_WAIT_MS = 4000;
const KEPT = [
  'agentId',
  'name',
  'kind',
  'url',
  'host',
  'app',
  'appName',
  'tool',
  'input',
  'from',
  'words',
  'part',
  'sig',
  'how',
  'cond',
  'every',
  'then',
] as const;

function toWatch(draft: WatchDraft) {
  const kept = KEPT.filter(field => draft[field] !== undefined).map(field => [field, draft[field]]);
  return {
    id: rid('w_'),
    createdAt: now(),
    on: true,
    looks: [],
    events: [],
    ...Object.fromEntries(kept),
  } as unknown as Watch;
}

const onOneLine = (text?: string) => WebRead.tidy(text).replaceAll('\n', ' ');

async function choosePartReader(watch: Watch, text?: string) {
  const page = await readQuickly(watch).catch(() => null);
  const isSame = page && !page.lost && onOneLine(page.text) === onOneLine(text);
  watch.how = !Platform.MAC || isSame ? 'quick' : 'window';
}

async function learnNoise(watch: Watch, text: string) {
  await wait(Math.min(AGAIN_MS, MOST_WAIT_MS));
  const again = await read(watch).catch(() => null);
  if (!again) return;
  watch.noisy = Changes.noise(text, again.text);
  watch.seen.text = again.text;
}

async function rememberNow(watch: Watch) {
  if (watch.kind === 'email') {
    watch.seen = { text: '', keys: [], at: now() };
    return;
  }
  const { text, items } = await read(watch);
  watch.seen = { text, at: now(), keys: items?.map(({ key }) => key) } as Seen;
  if (watch.kind === 'page' && !watch.part && !items) await learnNoise(watch, text);
  watch.seen.met = Changes.starts(watch.cond, watch.seen.text);
}

function tellBot(watch: Watch) {
  const { agentId, name, every, cond, id } = watch;
  const tells = lowerFirst(sayCond(cond, watch));
  leaveNote(
    agentId,
    name,
    `The user pressed Start watching. You now watch “${name}” (${where(watch)}), ${sayEvery(every)}: ${tells}. Id ${id}.`,
  );
}

async function begin(draft: WatchDraft) {
  const watch = toWatch(draft);
  if (watch.part) watch.number = /\d/.test(draft.text!);
  if (watch.kind === 'page' && watch.part) await choosePartReader(watch, draft.text);
  await rememberNow(watch);
  watch.looks.push([now(), 0]);
  watch.nextAt = now() + watch.every * MINUTE_MS;
  watches()[watch.id] = watch;
  draft.status = 'on';
  draft.watchId = watch.id;
  draft.already = !!watch.seen.met;
  saveWatches();
  refreshCard(draft);
  announce();
  tellBot(watch);
  return { ...draftOut(draft), watch: watchOut(watch) };
}

export async function startWatching(id: string) {
  const draft = openDraft(id, ['ask', 'busy']);
  if (draft.status === 'busy') return draftOut(draft);
  refuseWhenFull();
  draft.status = 'busy';
  draft.fault = '';
  refreshCard(draft);
  try {
    return await begin(draft);
  } catch (error) {
    draft.status = 'ask';
    draft.fault = (error as Error).message;
    saveWatches();
    refreshCard(draft);
    throw error;
  }
}
