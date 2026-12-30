import { useMemo, useRef } from 'react';
import type { ChatRow } from '@shared/chat.ts';
import { Chat, WaitingChat, type ChatNews } from '@/features/chat/index.ts';
import { Composer, PickedWords } from '@/features/composer/index.ts';
import { FindBar } from '@/features/find/index.ts';
import { cn } from '@/lib/cn.ts';
import { enter } from '@/lib/enter.ts';
import { useStore } from '@/lib/Store.ts';
import { chatTools } from '../actions/chatTools.ts';
import { showChat, showEarlier } from '../actions/chat.ts';
import { composerTools, pickedTools } from '../actions/composerTools.ts';
import { filmChoiceOf } from '../actions/films.ts';
import { Part } from '../Part.tsx';
import { chatStore } from '../state/chatStore.ts';
import { findStore } from '../state/find.ts';
import { messageBox } from '../state/messageBox.ts';
import { placeStore } from '../state/place.ts';
import { readingAloud } from '../state/readAloud.ts';
import { chatBotOf, team } from '../state/team.ts';

export function ChatPlace() {
  const isOpen = useStore(placeStore).name === 'chat';
  return (
    <div id="chatWrap" className={cn('relative min-h-0 flex-1 flex-col', isOpen ? 'flex' : 'hidden')}>
      <OwnFindBar />
      <div className="relative flex min-h-0 flex-1 flex-col">
        <div id="chat" className="flex-1 overflow-y-auto pt-64 pb-16">
          <div id="rows" className="mx-auto max-w-chat px-24">
            <Part name="The chat">
              <Rows />
            </Part>
          </div>
        </div>
        <Part name="The waiting Bot">
          <Waiting />
        </Part>
      </div>
      <Part name="The message box">
        <OwnComposer />
        <PickedWords {...pickedTools} />
      </Part>
    </div>
  );
}

function answersIn(rows: ChatRow[]) {
  const answers: ChatNews['answers'] = {};
  for (const { b } of rows) if (b.replyTo) answers[b.replyTo] ??= b.content ?? '';
  return answers;
}

const NO_ROWS: ChatRow[] = [];

function useChatNews(): ChatNews | null {
  const { main, agents, live, handoffs, name } = useStore(team);
  const chat = useStore(chatStore);
  const reading = useStore(readingAloud);
  const { isBlank, visit, hasMore } = chat;
  const botId = isBlank ? chat.botId : chat.shownBotId;
  const rows = isBlank ? NO_ROWS : chat.rows;
  const bots = useMemo(() => agents.map(chatBotOf), [agents]);
  const answers = useMemo(() => answersIn(rows), [rows]);
  const bot = bots.find(({ id }) => id === botId);
  if (!bot) return null;
  return {
    ...{ visit, bot, mainBot: main, team: bots, isLive: live.includes(botId), isBlank, hasMore },
    ...{ rows, reading, userName: name, tools: chatTools, answers },
    handOff: handoffs[botId]?.requestId ?? '',
  };
}

function Rows() {
  const news = useChatNews();
  const greeted = useRef(0);
  function opened() {
    const { visit, arrival } = chatStore.state;
    const chat = document.getElementById('chat');
    if (chat) chat.scrollTop = chat.scrollHeight;
    if (!visit || arrival === greeted.current) return;
    greeted.current = arrival;
    enter(document.getElementById('rows'));
  }
  return news && <Chat news={news} onOpened={opened} onDrawn={findStore.chatIsDrawn} />;
}

function Waiting() {
  const { main, agents } = useStore(team);
  const { botId, wait, opening } = useStore(chatStore);
  const bot = agents.find(({ id }) => id === botId);
  if (!bot || wait === 'none') return null;
  return (
    <WaitingChat
      key={wait === 'failed' ? `failed ${opening}` : opening}
      bot={chatBotOf(bot)}
      mainBot={main}
      wait={wait}
      onTryAgain={() => showChat(botId)}
      onGone={() => chatStore.change({ wait: 'none' })}
    />
  );
}

const NOBODY = { id: '', name: '', color: '', shape: '' };

function OwnComposer() {
  const { main, agents, live } = useStore(team);
  const { botId, rows, modelName } = useStore(chatStore);
  const bot = agents.find(({ id }) => id === botId);
  const mates = useMemo(() => agents.map(chatBotOf), [agents]);
  const news = {
    team: mates,
    ...{ bot: mates.find(({ id }) => id === botId) ?? NOBODY, mainBot: main, isLive: live.includes(botId) },
    ...{ model: bot?.room ? '' : modelName, films: filmChoiceOf(bot, rows) },
  };
  return <Composer news={news} tools={composerTools} />;
}

function OwnFindBar() {
  const find = useStore(findStore);
  const { hasMore } = useStore(chatStore);
  function close() {
    findStore.close();
    messageBox.focus();
  }
  return <FindBar news={{ ...find, hasMore }} onClose={close} onEarlierMessages={() => void showEarlier()} />;
}
