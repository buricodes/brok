import type { PendingItem } from '@shared/notch.ts';
import { prepareSpeech } from '@/lib/sound/speech.ts';
import { notch } from '../state/NotchStore.ts';
import { isMeetingLive } from '../state/viewOf.ts';
import { forSpeech } from '../talk/words.ts';
import { playCue } from '../voice/cues.ts';
import { speakPolitely } from '../voice/lane.ts';
import { play, stopSound } from '../voice/player.ts';

const SHOWN_MS = 9000;
const LONGEST_SPOKEN = 260;
const FIRST_PERSON = /^\s*(i|i'm|i've|i'd|i'll|let me|can i|could i|may i)\b/i;

const NEEDS: Record<string, string> = {
  secret: 'needs a password or key from you',
  app: 'would like to use one of your apps',
  form: 'needs a few details from you',
};

const seen = new Set<string>();
let spokenFor: string | null = null;

export function assistantLine({ botId, botName, kind, summary }: PendingItem, mainBot?: string | null) {
  const about = summary && !FIRST_PERSON.test(summary) ? ` ${summary}` : '';
  const isApproval = kind === 'approval';
  if (botId && botId === mainBot)
    return isApproval
      ? 'I need your okay before I carry on, it is in the notch.'
      : `I need something from you.${about}`;
  const who = `Hey, ${botName || 'One of your Bots'}`;
  if (isApproval) return `${who} needs your okay before it carries on. Have a look in the notch.`;
  return `${who} ${NEEDS[kind] ?? 'has a question for you'}.${about}`;
}

export function hushPop(id?: string) {
  if (!spokenFor || (id && spokenFor !== id)) return;
  spokenFor = null;
  stopSound();
  notch.change({ attentionUntil: 0 });
}

async function pop(item: PendingItem) {
  const { pending, news } = notch.state;
  if (!pending.some(({ id }) => id === item.id)) return;
  notch.change({ attentionUntil: Date.now() + SHOWN_MS });
  if (item.kind === 'memory' || isMeetingLive(notch.state)) return;
  spokenFor = item.id;
  playCue('needs');
  const line = forSpeech(item.said || assistantLine(item, news.main));
  await play(prepareSpeech(line.slice(0, LONGEST_SPOKEN)));
  if (spokenFor === item.id) spokenFor = null;
}

export function takePending(pending: PendingItem[]) {
  const ids = new Set(pending.map(({ id }) => id));
  if (spokenFor && !ids.has(spokenFor)) hushPop();
  for (const item of pending) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    void speakPolitely('pop', () => pop(item));
  }
  for (const id of seen) if (!ids.has(id)) seen.delete(id);
}
export const forgetAsk = (id: string) => seen.delete(id);
