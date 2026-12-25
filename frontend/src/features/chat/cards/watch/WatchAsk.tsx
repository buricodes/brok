import { useState } from 'react';
import type { WatchDraft } from '@shared/watches.ts';
import { Face } from '@/components/Face.tsx';
import { PageButton } from '@/components/PageButton.tsx';
import { WatchDraftForm } from '@/components/watch/WatchDraftForm.tsx';
import { cn } from '@/lib/cn.ts';
import { useWindowActions } from '@/lib/windowActions.ts';
import { botIn, type ChatAround, type ChatTools } from '../../chat.ts';
import type { CardProps } from '../Card.tsx';
import { SmoothHeight } from './SmoothHeight.tsx';
import { useDraftActions } from './useDraftActions.ts';
import { whatItWatches } from './watchCardWords.ts';

const stepOf = ({ status }: WatchDraft) => (status === 'busy' ? 'ask' : status);

export function WatchAsk({ row, around }: CardProps) {
  const draft = row.b.message?.draft;
  if (!draft || !('cond' in draft)) return null;
  return (
    <SmoothHeight
      changedBy={draft}
      className="flex max-w-full min-w-0 flex-col items-start pt-4 pb-12 text-option motion-reduce:**:animate-none! motion-reduce:**:duration-1!"
    >
      <Steps draft={draft} around={around} />
    </SmoothHeight>
  );
}

function Steps({ draft, around }: { draft: WatchDraft; around: ChatAround }) {
  const step = stepOf(draft);
  const [firstStep] = useState(step);
  if (step === 'ask') return <Question draft={draft} onNote={around.tools.note} />;
  if (step === 'on') return <Watching draft={draft} around={around} isJustStarted={step !== firstStep} />;
  return <p className="m-0 text-dim">{`You chose not to watch ${draft.name}.`}</p>;
}

function Question({ draft, onNote }: { draft: WatchDraft; onNote: ChatTools['note'] }) {
  const { isStarting, change, start, leave } = useDraftActions(draft.id, onNote);
  return (
    <section aria-label={`Start watching ${draft.name}`}>
      <WatchDraftForm
        draft={draft}
        isBusy={isStarting || draft.status === 'busy'}
        onChange={change}
        onStart={start}
        onLeave={leave}
      />
    </section>
  );
}

interface WatchingProps {
  draft: WatchDraft;
  around: ChatAround;
  isJustStarted: boolean;
}

function Watching({ draft, around, isJustStarted }: WatchingProps) {
  const { openPlace } = useWindowActions();
  const bot = botIn(around, draft.agentId);
  return (
    <div
      role="status"
      className={cn(
        'flex max-w-560 items-center gap-14 py-6',
        isJustStarted && '*:animate-flip last:*:delay-70',
      )}
    >
      <Face bot={bot} mainBot={around.mainBot} size={44} />
      <div className="min-w-0">
        <h4 className="m-0 text-helper font-semibold tracking-helper text-balance wrap-anywhere">
          {`${bot.name} is watching ${draft.name}`}
        </h4>
        <p className="m-0 mt-2 text-pretty text-dim">{whatItWatches(draft, bot.name)}</p>
        <div className="mt-10 flex flex-wrap gap-8">
          <PageButton onClick={() => openPlace('routines')}>See all it watches</PageButton>
        </div>
      </div>
    </div>
  );
}
