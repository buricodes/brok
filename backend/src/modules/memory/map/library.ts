import path from 'node:path';
import { clips, routines } from '../repository.ts';
import type { BotRef, MapClip } from '../types.ts';
import type { MapDraft } from './draft.ts';

type Counts = Record<string, number>;

const MOST_TOPICS = 12;
const TOO_WIDE = 'general';

export function libraryOwner<Bot extends BotRef>(bots: Bot[]): Bot | undefined {
  const mediaRoutines = (id: string) =>
    routines().filter(({ agentId, prompt }) => agentId === id && /librar|asset|media/i.test(prompt || ''))
      .length;
  return [...bots].sort((one, other) => mediaRoutines(other.id) - mediaRoutines(one.id))[0];
}

const topicKey = (topic: unknown) => String(topic).toLowerCase().trim().replace(/s$/, '');
const mostFirst = (counts: Counts) => Object.entries(counts).sort((one, other) => other[1] - one[1]);

function countTopics(list: MapClip[]) {
  const counts: Counts = {};
  const spellings: Record<string, Counts> = {};
  for (const topic of list.flatMap(({ topics }) => topics || [])) {
    const key = topicKey(topic);
    if (!key || key === TOO_WIDE) continue;
    counts[key] = (counts[key] || 0) + 1;
    const spelling = (spellings[key] ??= {});
    spelling[topic] = (spelling[topic] || 0) + 1;
  }
  return { counts, spellings };
}

function topicName(spellings: Counts) {
  const usual = mostFirst(spellings)[0]![0];
  if (usual.length <= 2) return usual.toUpperCase();
  const isPlain = usual === usual.toLowerCase();
  return isPlain ? usual.replace(/^\w/, letter => letter.toUpperCase()) : usual;
}

function addTopics({ add, link }: MapDraft, hub: string, list: MapClip[]) {
  const { counts, spellings } = countTopics(list);
  const topics = mostFirst(counts).slice(0, MOST_TOPICS);
  for (const [key, count] of topics) {
    const name = topicName(spellings[key]!);
    const id = add({ id: `hub:t:${key}`, type: 'hub', name, detail: `${count} library items about ${name}` });
    link(hub, id, 'hub');
  }
  return topics.map(([key]) => key);
}

function addClip({ add }: MapDraft, { file, scene, topics, type }: MapClip, index: number) {
  const detail = [...(scene || []).slice(0, 2), ...(topics || []).slice(0, 3)].join(' · ');
  const name = path.basename(file || 'item');
  return add({ id: `lib:${index}`, type: 'item', name, detail, kind: type || 'file', file });
}

export function addLibrary(map: MapDraft, bots: BotRef[]) {
  const list = clips();
  if (!list.length) return;
  const owner = libraryOwner(bots)?.id || map.main;
  const hub = map.addHub('library', 'Library', owner, `${list.length} saved clips and images`);
  const shown = addTopics(map, hub, list);
  list.forEach((clip, index) => {
    const topic = (clip.topics || []).map(topicKey).find(key => shown.includes(key));
    map.link(topic ? `hub:t:${topic}` : hub, addClip(map, clip, index));
  });
}
