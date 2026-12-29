import { FileViewer } from '@/features/files/index.ts';
import { LookPanel } from '@/features/look/index.ts';
import { PageViewer } from '@/features/pages/index.ts';
import { SidePanel } from '@/features/side/index.ts';
import type { Bot } from '@shared/window.ts';
import { lookOf } from '@shared/faces/index.ts';
import { cn } from '@/lib/cn.ts';
import { useStore } from '@/lib/Store.ts';
import { openChat } from '../actions/chat.ts';
import { openTakeOver } from '../actions/overlays.ts';
import { pageViewerActions } from '../actions/pageMenus.tsx';
import { showPlace } from '../actions/places.ts';
import { Part } from '../Part.tsx';
import { lookStore } from '../state/look.ts';
import { attempt, note } from '../state/note.ts';
import { sidePanel } from '../state/sidePanel.ts';
import { messageBox } from '../state/messageBox.ts';
import { chatBotOf, team } from '../state/team.ts';
import { WindowIcon } from './WindowIcon.tsx';

const ROUND = 'grid size-32 place-items-center rounded-half bg-transparent text-text hover:bg-raised';

export function OwnSidePanel() {
  const { shown, isOpen, isWide, visit } = useStore(sidePanel);
  const isPage = shown?.kind === 'page';
  const isFile = shown?.kind === 'file';
  const hasOwnHead = isPage || isFile;
  return (
    <div
      id="side"
      className={cn(
        'side-panel',
        isOpen && 'side-open',
        isWide && 'side-wide',
        isPage && 'side-page',
        isFile && 'side-file',
        shown?.kind === 'look' && 'side-look',
      )}
    >
      {!hasOwnHead && (
        <div className="flex h-60 flex-none items-center justify-end gap-8 pr-12 pl-18">
          {shown?.kind === 'bot' && (
            <button type="button" title="Wider" onClick={sidePanel.toggleWide} className={ROUND}>
              <WindowIcon name="wider" />
            </button>
          )}
          <button type="button" title="Close" onClick={sidePanel.close} className={ROUND}>
            <WindowIcon name="close" />
          </button>
        </div>
      )}
      <div
        id="sideBody"
        className={cn(
          'min-h-0 flex-1 overscroll-contain',
          hasOwnHead
            ? 'flex flex-col overflow-hidden *:min-h-0 *:flex-1'
            : 'overflow-y-auto px-16 pt-16 pb-16',
        )}
      >
        {shown?.kind === 'bot' && (
          <Part key={`${shown.botId} ${visit}`} name="The side panel">
            <BotPanel botId={shown.botId} />
          </Part>
        )}
        {shown?.kind === 'look' && (
          <Part name="Look">
            <LookBeside />
          </Part>
        )}
        {isFile && (
          <Part key={shown.place} name="The file beside the chat">
            <FileViewer place={shown.place} onAsk={messageBox.addFile} onClose={sidePanel.close} />
          </Part>
        )}
        {isPage && (
          <Part key={shown.pageId} name="The page beside the chat">
            <PageBeside pageId={shown.pageId} />
          </Part>
        )}
      </div>
    </div>
  );
}

function LookBeside() {
  const look = useStore(lookStore);
  return <LookPanel look={look} onChange={lookStore.change} onStartOver={lookStore.startOver} />;
}

const sideBotOf = (bot: Bot, mainBot: string) => ({
  ...chatBotOf(bot),
  ...{ purpose: bot.purpose, description: bot.description, look: lookOf(bot, mainBot) },
});

function BotPanel({ botId }: { botId: string }) {
  const { main, agents } = useStore(team);
  const { shown, opening } = useStore(sidePanel);
  const bot = agents.find(({ id }) => id === botId);
  if (!bot || shown?.kind !== 'bot') return null;
  const saved = async () => {
    note('Saved');
    await team.refresh();
  };
  const deleted = async () => {
    sidePanel.close();
    await team.refresh();
    await openChat(team.mainBot);
  };
  return (
    <section>
      <SidePanel
        news={{ opening, tab: shown.tab, bot: sideBotOf(bot, main), mainBot: main }}
        onTab={sidePanel.open}
        onSaved={() => void attempt(saved)}
        onShare={() => showPlace('share', { agentId: botId })}
        onDeleted={() => void attempt(deleted)}
        onReadSkill={item => showPlace('skill', { agentId: botId, item })}
        onTakeOver={() => openTakeOver(botId)}
        onStartFresh={() => showPlace('fresh', { agentId: botId })}
        onProblem={note}
      />
    </section>
  );
}

function PageBeside({ pageId }: { pageId: string }) {
  const { main, agents, live } = useStore(team);
  return (
    <section>
      <PageViewer
        id={pageId}
        isFull={false}
        bots={agents}
        mainBot={main}
        workingBots={live}
        {...pageViewerActions(false)}
      />
    </section>
  );
}
