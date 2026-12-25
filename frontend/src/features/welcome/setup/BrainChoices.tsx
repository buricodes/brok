import { cn } from '@/lib/cn.ts';
import type { Welcome } from '@shared/welcome.ts';
import type { ScreenProps } from '../screenProps.ts';
import { chooseBrain } from './actions.ts';

const localNote = ({ local, mem }: Welcome) =>
  local
    ? `Free and private. A ${local} GB download, chosen for your ${mem} GB of memory.`
    : `Free and private, but it needs more memory than the ${mem} GB here.`;

const choicesFor = (welcome: Welcome) => [
  {
    id: 'claude',
    name: 'Your Claude subscription',
    note: 'The easiest. Uses the plan you already pay for.',
  },
  {
    id: 'key',
    name: 'An API key',
    note: 'From Anthropic, OpenAI, Google and others. You pay for what you use.',
  },
  { id: 'local', name: `A model on ${welcome.here}`, note: localNote(welcome) },
];

function Providers({ desk, state }: ScreenProps) {
  return (
    <div role="group" aria-label="Whose key" className="ms-32 mt-4 flex flex-wrap gap-6">
      {state.welcome.providers.map(({ id, name }) => (
        <button
          key={id}
          type="button"
          aria-pressed={state.provider === id}
          onClick={() => desk.change({ provider: id })}
          className={cn(
            'min-h-34 rounded-tab px-12 text-welcome-tab font-semibold transition-colors duration-150',
            state.provider === id ? 'bg-either-chosen text-text' : 'bg-either text-dim',
          )}
        >
          {name}
        </button>
      ))}
    </div>
  );
}

export function BrainChoices({ desk, state }: ScreenProps) {
  const { brain, welcome } = state;
  const isDone = welcome.items.brain.ready && !welcome.items.brain.job;
  return (
    <div role="radiogroup" aria-label="What your Bots think with" className="mt-14 grid gap-2">
      {choicesFor(welcome).map(({ id, name, note }) => (
        <div key={id} className="contents">
          <button
            type="button"
            role="radio"
            aria-checked={brain === id}
            onClick={() => void chooseBrain(desk, id)}
            className="grid w-full grid-cols-[20px_minmax(0,1fr)] items-start gap-12 rounded-none py-9 text-nav"
          >
            <i
              className={cn(
                'mt-3 size-18 rounded-button transition-shadow duration-200 ease-out',
                brain === id ? 'shadow-radio-on' : 'shadow-radio',
              )}
            />
            <span className="block text-welcome-small text-dim">
              <b className="font-semibold text-text">{name}</b>
              <span className="block">{note}</span>
            </span>
          </button>
          {id === 'key' && brain === 'key' && !isDone && <Providers desk={desk} state={state} />}
        </div>
      ))}
    </div>
  );
}
