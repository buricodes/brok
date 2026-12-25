import { useEffect, useState } from 'react';
import { PageButton } from '@/components/PageButton.tsx';
import { usePageTools } from '../tools.ts';
import { DayLine } from './DayLine.tsx';
import { IDEAS, nextIdea, type Idea } from './ideas.ts';

const STEP_MS = 45;

export function DayIdeas({ agentId }: { agentId: string }) {
  const { onSay } = usePageTools();
  const [chosen, setChosen] = useState(-1);

  useEffect(() => {
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => setChosen(nextIdea(new Date().getHours())));
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <div>
      <DayLine chosen={chosen} />
      <div className="grid border-t border-fill">
        {IDEAS.map((idea, place) => (
          <IdeaRow
            key={idea.title}
            idea={idea}
            delay={place * STEP_MS}
            onPoint={() => setChosen(place)}
            onUse={() => onSay(idea.words, agentId)}
          />
        ))}
      </div>
      <PageButton className="mt-16" onClick={() => onSay('Set up a routine for me: ', agentId)}>
        Something else
      </PageButton>
    </div>
  );
}

interface IdeaRowProps {
  idea: Idea;
  delay: number;
  onPoint: () => void;
  onUse: () => void;
}

function IdeaRow({ idea, delay, onPoint, onUse }: IdeaRowProps) {
  return (
    <button
      type="button"
      onMouseEnter={onPoint}
      onFocus={onPoint}
      onClick={onUse}
      style={{ animationDelay: `${delay}ms` }}
      className="group/idea idea-motion -mx-12 grid animate-idea-in grid-cols-[96px_minmax(0,1fr)_auto] items-center gap-12 rounded-row px-12 py-14 hover:bg-fill-faint active:transform-[scale(0.99)] broad:grid-cols-[132px_minmax(0,1fr)_auto] broad:gap-18"
    >
      <span className="border-b border-rule text-hour tabular-nums">
        {idea.time}
        <small className="block text-small font-normal text-text-quiet">{idea.often}</small>
      </span>
      <span>
        <b className="mb-2 block text-control font-medium">{idea.title}</b>
        <small className="block text-small font-normal text-text-quiet">{idea.words}</small>
      </span>
      <span className="rounded-panel bg-fill px-14 py-7 text-detail font-medium transition-colors duration-140 ease-[ease] group-hover/idea:bg-text group-hover/idea:text-page group-focus-visible/idea:bg-text group-focus-visible/idea:text-page">
        Set up
      </span>
    </button>
  );
}
