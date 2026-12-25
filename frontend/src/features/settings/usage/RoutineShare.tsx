import { Button } from '@/components/Button.tsx';

const WORTH_SAYING = 25;
const SOURCES = [
  { id: 'user', words: 'your messages' },
  { id: 'automation', words: 'routines' },
  { id: 'agent', words: 'Bots asking each other' },
];

interface RoutineShareProps {
  sources: Record<string, number>;
  all: number;
  onGoTo: (page: string) => void;
}

export function RoutineShare({ sources, all, onGoTo }: RoutineShareProps) {
  const shareOf = (id: string) => ((sources[id] ?? 0) / all) * 100;
  const routines = shareOf('automation');
  if (routines <= WORTH_SAYING) return null;
  const started = SOURCES.filter(({ id }) => shareOf(id) > 1)
    .map(({ id, words }) => `${Math.round(shareOf(id))}% ${words}`)
    .join(', ');
  return (
    <section className="mt-34 flex flex-wrap items-center gap-20 border-y border-rule py-18">
      <div className="min-w-260 flex-1">
        <h3 className="text-tip-title leading-20 font-bold">
          {`Routines are ${Math.round(routines)}% of all usage`}
        </h3>
        <p className="text-pretty text-dim">
          What started the work: {started}. Run routines on a lighter model, or on this computer, and your
          plan lasts longer.
        </p>
      </div>
      <Button look="primary" onClick={() => onGoTo('models')}>
        Choose a model
      </Button>
    </section>
  );
}
