import { notchNewsSchema, type NotchNews } from '@shared/notch.ts';
import { recordMeeting } from '@/lib/sound/recordMeeting.ts';
import { takeDay } from '../day/dayActions.ts';
import { takeLanguage } from '../dictation/language.ts';
import { takeMacJob } from '../macWork/macWatch.ts';
import { callSound } from '../meeting/callSound.ts';
import { takeMeeting } from '../meeting/takeMeeting.ts';
import { notch } from '../state/NotchStore.ts';
import { takeSwap } from '../talk/swap.ts';
import { read } from '../state/post.ts';
import { takePending } from './popping.ts';

const POLL_MS = { talking: 450, meeting: 900, usual: 1500 };

function inOrder({ pending, mac }: NotchNews) {
  if (!mac?.waiting) return pending;
  const isForMac = ({ botId }: NotchNews['pending'][number]) => Number(botId === mac.botId);
  return [...pending].sort((a, b) => isForMac(b) - isForMac(a));
}

export async function refreshNews() {
  const news = await read('/brok/notch', notchNewsSchema).catch(() => null);
  if (!news) return notch.tick();
  const { mac: job, meet, day, unread } = news;
  const pending = inOrder(news);
  takeLanguage(news.language);
  takeMacJob(job);
  takeSwap(news.talk?.changed);
  const isAskedLater = !!job?.waiting && notch.state.isAskedLater;
  notch.change({ news, pending, unread: unread ?? 0, isAskedLater });
  takeMeeting(meet ?? null);
  recordMeeting(meet?.mode === 'live' ? meet : null, 'notch', callSound);
  takePending(pending);
  takeDay(day);
}

function pause() {
  const { news, isConversation, meeting } = notch.state;
  if (news.mac || isConversation) return POLL_MS.talking;
  const mode = meeting.now?.mode;
  return mode === 'live' || mode === 'writing' ? POLL_MS.meeting : POLL_MS.usual;
}
export async function watchNews() {
  await refreshNews().catch(() => undefined);
  setTimeout(() => void watchNews(), pause());
}
