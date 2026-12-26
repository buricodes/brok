import { DISLIKE, DISLIKE_REASONS, isPleased, type MessageReaction, type Reason } from '@shared/reactions.ts';

interface AfterReactionProps {
  reaction: MessageReaction;
  botName: string;
  onExplain: (reason: Reason) => void;
}

const LINE = 'flex min-h-28 animate-up-in flex-wrap items-center gap-6 ps-4 text-small text-text-quiet';

export function AfterReaction({ reaction: { emoji, reason }, botName, onExplain }: AfterReactionProps) {
  if (isPleased(emoji)) return <Said>{`${botName} will look for more like this.`}</Said>;
  if (emoji !== DISLIKE) return null;
  if (reason) return <Said key={reason}>{`Thanks. ${botName} keeps that in mind.`}</Said>;
  return (
    <div role="group" aria-label="What was wrong?" className={LINE}>
      <span>What was wrong?</span>
      {DISLIKE_REASONS.map(each => (
        <button
          key={each}
          type="button"
          onClick={() => onExplain(each)}
          className="h-28 rounded-pill bg-chip px-12 text-small font-medium text-text transition-colors duration-120 hover:bg-chip-hover active:scale-97"
        >
          {each}
        </button>
      ))}
    </div>
  );
}

const Said = ({ children }: { children: string }) => (
  <p role="status" className={`m-0 ${LINE}`}>
    {children}
  </p>
);
