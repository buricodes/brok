import type { OpenPromise } from '@shared/meetings.ts';
import { Icon } from '@/components/Icon.tsx';
import { callBrok } from '@/lib/api.ts';
import { cn } from '@/lib/cn.ts';
import { doneSchema } from '@/lib/saving.ts';
import { useKeptState } from '@/lib/useKeptState.ts';
import { GiveButton } from '../GiveButton.tsx';
import { ROW, RowWords } from '../Row.tsx';
import { useTools, type NamedBot } from '../tools.ts';
import { useJob } from '../useJob.ts';
import { dayOf } from '../words.ts';

interface PromisedProps {
  promises: OpenPromise[];
  onGiven: () => Promise<unknown>;
}

const nameOf = ({ meet, id }: OpenPromise) => `${meet}:${id}`;

function noteFor(promise: OpenPromise, bots: NamedBot[]) {
  const bot = bots.find(({ id }) => id === promise.given);
  if (bot) return `${bot.name} will show you before anything is sent`;
  const whose = [promise.who === 'you' ? 'You' : promise.who, promise.when].filter(Boolean).join(', ');
  return `${whose}, from ${promise.title}, ${dayOf(promise.day)}`;
}

export function Promised({ promises, onGiven }: PromisedProps) {
  const { bots } = useTools();
  const { run } = useJob();
  const [ticked, setTicked] = useKeptState<Record<string, boolean>>('meetings-ticked', {});

  function tick(promise: OpenPromise) {
    const name = nameOf(promise);
    const done = !ticked[name];
    setTicked({ ...ticked, [name]: done });
    void run(() => callBrok('meet-done', { id: promise.meet, todo: promise.id, done }, doneSchema));
  }

  return promises.map(promise => {
    const isDone = !!ticked[nameOf(promise)];
    return (
      <div key={nameOf(promise)} data-promise={nameOf(promise)} className={ROW}>
        <TickBox label={promise.task} isOn={isDone} onPress={() => tick(promise)} />
        <RowWords title={promise.task} isDone={isDone} note={noteFor(promise, bots)} />
        {(promise.who === 'you' || promise.given) && (
          <GiveButton meetingId={promise.meet} promise={promise} onGiven={onGiven} />
        )}
      </div>
    );
  });
}

interface TickBoxProps {
  label: string;
  isOn: boolean;
  onPress: () => void;
}

function TickBox({ label, isOn, onPress }: TickBoxProps) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={isOn}
      aria-label={label}
      onClick={onPress}
      className={cn(
        'tick-motion relative grid size-24 flex-none place-items-center rounded-segment text-start text-page after:absolute after:-inset-8',
        isOn ? 'bg-ok shadow-ticked' : 'shadow-tick',
      )}
    >
      {isOn && <Icon name="tick" className="size-15" />}
    </button>
  );
}
