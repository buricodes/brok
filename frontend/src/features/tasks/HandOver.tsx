import { useState, type FormEvent } from 'react';
import type { Board } from '@shared/tasks.ts';
import { cn } from '@/lib/cn.ts';
import { useStore } from '@/lib/Store.ts';
import { shake } from './motion/play.ts';
import { Rolling } from './rows/Rolling.tsx';
import { TaskFace } from './rows/TaskFace.tsx';
import { FIELD, FORM, SubmitButton } from './SubmitButton.tsx';
import { hintFor } from './sorting.ts';
import { botsToPick, type TeamBot } from './team.ts';
import { useTasks } from './TasksContext.ts';
import { newTask } from './view.ts';

interface HandOverProps {
  board: Board;
  onHandOver: (botId: string, text: string) => Promise<void>;
}

export function HandOver({ board, onHandOver }: HandOverProps) {
  const { team } = useTasks();
  const { text, botId } = useStore(newTask);
  const [isSending, setIsSending] = useState(false);
  const chosen = botId ?? team.mainBot;

  async function handOver(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const words = text.trim();
    if (!words) {
      event.currentTarget.querySelector('input')?.focus();
      return void shake(event.currentTarget);
    }
    setIsSending(true);
    await onHandOver(chosen, words);
    setIsSending(false);
  }

  return (
    <div data-tour="hand-over" className="@container">
      <form
        data-hand-over
        onSubmit={event => void handOver(event)}
        className={cn(FORM, 'min-h-56 flex-wrap rounded-bubble py-8 ps-18 pe-8 @max-hand-over:ps-14')}
      >
        <input
          data-new-task
          value={text}
          onChange={event => newTask.write(event.target.value)}
          placeholder="What needs doing?"
          aria-label="What needs doing?"
          autoComplete="off"
          className={cn(FIELD, 'basis-200 text-found @max-hand-over:basis-full @max-hand-over:ps-4')}
        />
        <div
          data-picker
          role="group"
          aria-label="Who should do it"
          className="me-auto flex max-w-full flex-none flex-wrap"
        >
          {botsToPick(team).map(bot => (
            <BotChoice key={bot.id} bot={bot} isChosen={bot.id === chosen} />
          ))}
        </div>
        <SubmitButton size="large" isDisabled={isSending}>
          Hand over
          <span
            aria-hidden="true"
            className="inline-block transition-[translate] duration-320 ease-springy group-hover/submit:translate-x-4"
          >
            →
          </span>
        </SubmitButton>
      </form>
      <p className="m-0 mt-9 ms-18 min-h-20 text-detail text-pretty text-dim">
        <Rolling>{hintFor(team, chosen, board)}</Rolling>
      </p>
    </div>
  );
}

function BotChoice({ bot, isChosen }: { bot: TeamBot; isChosen: boolean }) {
  const { team, actions } = useTasks();
  const name = bot.id === team.mainBot ? 'Let Brok choose' : bot.name;
  return (
    <button
      type="button"
      aria-pressed={isChosen}
      aria-label={name}
      title={name}
      onClick={() => actions.chooseBot(bot.id)}
      className={cn(
        'choice-motion grid h-40 w-34 place-items-center',
        'hover:-translate-y-3 hover:scale-105 hover:opacity-100',
        isChosen ? 'scale-100 opacity-100' : 'scale-80 opacity-42',
      )}
    >
      <TaskFace bot={bot} size={30} place="who" />
    </button>
  );
}
