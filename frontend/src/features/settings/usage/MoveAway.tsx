import type { BotLook } from '@shared/usage.ts';
import { Button } from '@/components/Button.tsx';
import { Face } from '@/components/Face.tsx';
import { cn } from '@/lib/cn.ts';
import { useNeedsLocalModel } from './useUsage.ts';

interface MoveAwayProps {
  bots: BotLook[];
  mainBot: string;
  moved: Record<string, boolean>;
  onToggle: (id: string) => void;
  onGoTo: (page: string) => void;
}

export function MoveAway({ bots, mainBot, moved, onToggle, onGoTo }: MoveAwayProps) {
  return (
    <div className="mt-18 flex min-h-62 flex-wrap items-center gap-8 border-y border-rule py-14">
      <span className="me-4">What if these ran on this computer?</span>
      {bots.map(bot => (
        <button
          key={bot.id}
          type="button"
          aria-pressed={!!moved[bot.id]}
          onClick={() => onToggle(bot.id)}
          className={cn(
            'chip-motion inline-flex h-34 items-center gap-7 rounded-field ps-7 pe-12',
            'text-action leading-20 font-semibold active:scale-96',
            moved[bot.id] ? 'bg-text text-page' : 'bg-button hover:bg-button-hover',
          )}
        >
          <Face bot={bot} mainBot={mainBot} size={22} />
          {bot.name}
        </button>
      ))}
      <span className="flex-1" />
      {Object.values(moved).some(Boolean) && <SetUpButton onGoTo={onGoTo} />}
    </div>
  );
}

function SetUpButton({ onGoTo }: { onGoTo: (page: string) => void }) {
  const needsModel = useNeedsLocalModel();
  return (
    <Button look="primary" onClick={() => onGoTo('models')}>
      {needsModel ? 'Get a model' : 'Set it up'}
    </Button>
  );
}
