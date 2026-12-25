import { useState } from 'react';
import type { WatchDraft } from '@shared/watches.ts';
import { Face } from '@/components/Face.tsx';
import { cn } from '@/lib/cn.ts';
import { SmallTitle } from '../SmallTitle.tsx';
import { usePageTools } from '../tools.ts';
import type { DraftActions } from './draftActions.ts';
import { ChoiceGrid, ChoiceName } from '@/components/watch/WatchChoices.tsx';
import { WatchDraftForm } from '@/components/watch/WatchDraftForm.tsx';

interface WatchSetupProps {
  draft: WatchDraft;
  actions: DraftActions;
  isJustFound: boolean;
}

export function WatchSetup({ draft, actions, isJustFound }: WatchSetupProps) {
  const { attempt, bots, botOf, mainBot } = usePageTools();
  const [isStarting, setIsStarting] = useState(false);
  const isBusy = isStarting || draft.status === 'busy';

  async function start() {
    setIsStarting(true);
    await actions.start(draft);
    setIsStarting(false);
  }

  return (
    <section
      aria-label="Start watching"
      className={cn('mt-18 border-b border-rule pb-22', isJustFound && '*:animate-flip')}
    >
      <div className="flex items-center gap-12">
        <Face bot={botOf(draft.agentId)} mainBot={mainBot} size={38} />
        <SmallTitle>{draft.name}</SmallTitle>
      </div>
      <WatchDraftForm
        draft={draft}
        isBusy={isBusy}
        onChange={wish => attempt(() => actions.change(draft, wish))}
        onStart={() => void start()}
        onLeave={() => void attempt(() => actions.leave(draft))}
      >
        {bots.length > 1 && (
          <WhoWatches
            chosen={draft.agentId}
            onChoose={agentId => attempt(() => actions.change(draft, { agentId }))}
          />
        )}
      </WatchDraftForm>
    </section>
  );
}

function WhoWatches({ chosen, onChoose }: { chosen: string; onChoose: (id: string) => void }) {
  const { bots, mainBot } = usePageTools();
  return (
    <ChoiceGrid isClose>
      <ChoiceName isTall>Who</ChoiceName>
      <div role="group" aria-label="Who watches it" className="flex flex-wrap gap-2">
        {bots.map(bot => (
          <button
            key={bot.id}
            type="button"
            aria-pressed={bot.id === chosen}
            aria-label={bot.name}
            title={bot.name}
            onClick={() => onChoose(bot.id)}
            className="group/who grid size-42 place-items-center rounded-row"
          >
            <Face
              bot={bot}
              mainBot={mainBot}
              size={30}
              className={cn(
                'who-motion',
                bot.id !== chosen &&
                  'scale-84 brightness-55 grayscale-100 group-hover/who:brightness-100 group-hover/who:grayscale-0',
              )}
            />
          </button>
        ))}
      </div>
    </ChoiceGrid>
  );
}
