import type { ZodType } from 'zod';
import type { ChatRow } from '@shared/chat.ts';
import { eventSchemas } from '@shared/window.ts';
import { freshStepSchema } from '@shared/botComputer.ts';
import { fileAddress } from '@/lib/fileAddress.ts';
import { openChat } from '../actions/chat.ts';
import { chatStore } from '../state/chatStore.ts';
import { meetings } from '../state/meetings.ts';
import { attempt } from '../state/note.ts';
import { isChatOpen } from '../state/place.ts';
import { computerSignal, markUpSignal } from '../state/signals.ts';
import { tasksPage } from '../state/tasks.ts';
import { team } from '../state/team.ts';
import { unseen } from '../state/unseen.ts';
import { hearFamilies } from './families.ts';

const PICTURE = /\.(png|jpe?g|gif|webp|svg)$/i;
const PICTURE_DATA = /^data:image\//;
const isPictureName = (name = '') => PICTURE.test(name) || PICTURE_DATA.test(name);

const picturesIn = (rows: ChatRow[]) =>
  rows.flatMap(({ b }) => {
    const { type, url, name } = b.message ?? {};
    const isPicture = b.kind === 'send-message' && type === 'attachment' && url;
    if (!isPicture || !(isPictureName(url) || isPictureName(name))) return [];
    return [{ address: fileAddress(url), name: name ?? '', at: b.timestampMs ?? 0 }];
  });

function hearRows({ agentId, rows }: { agentId: string; rows: ChatRow[] }) {
  markUpSignal.tell({ kind: 'pictures', agentId, pictures: picturesIn(rows) });
  team.hearFrom(agentId);
  if (agentId === chatStore.state.botId && isChatOpen()) chatStore.take(rows);
  else unseen.hear(agentId, rows);
}

function hearLive({ agentId, running, handoff }: ReturnType<typeof eventSchemas.live.parse>) {
  team.hearWork(agentId, running, handoff);
  markUpSignal.tell({ kind: 'work', agentId });
  computerSignal.tell({ botId: agentId, news: { isWorking: running } });
}

function hearState({ agentId, families }: ReturnType<typeof eventSchemas.state.parse>) {
  const step = freshStepSchema.safeParse(families.find(name => name.startsWith('box:'))?.slice(4));
  if (step.success && agentId) computerSignal.tell({ botId: agentId, news: { step: step.data } });
  hearFamilies(families);
}

function hearCounts({ needs, unread }: { needs: number; unread: number }) {
  if (team.state.needs !== needs) tasksPage.news();
  if (team.state.needs !== needs || team.state.unread !== unread) team.change({ needs, unread });
}

async function catchUp() {
  await team.refresh();
  if (isChatOpen() && chatStore.state.botId) await openChat(chatStore.state.botId);
}

export function listenToBrok() {
  const events = new EventSource('/brok/app/events');
  let wasConnected = false;
  const on = <News>(name: string, schema: ZodType<News>, hear: (news: News) => void) =>
    events.addEventListener(name, ({ data }: MessageEvent<string>) => {
      const news = schema.safeParse(JSON.parse(data));
      if (news.success) hear(news.data);
      else console.error(`Brok sent ${name} news in a form this window does not know`, news.error);
    });
  on('rows', eventSchemas.rows, hearRows);
  on('live', eventSchemas.live, hearLive);
  on('state', eventSchemas.state, hearState);
  on('ping', eventSchemas.ping, hearCounts);
  on('meeting', eventSchemas.meeting, live => void meetings.hear(live).catch(() => undefined));
  events.addEventListener('roster', () => void attempt(team.refresh));
  events.addEventListener('hello', () => {
    if (wasConnected) void attempt(catchUp);
    wasConnected = true;
  });
}
