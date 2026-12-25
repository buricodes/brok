import type { Reminder, ReminderHabit } from '@shared/reminder.ts';
import { SoftButton } from '@/components/SoftButton.tsx';
import { cn } from '@/lib/cn.ts';
import { QuietButton, ReminderText, ReminderTitle } from './pieces.tsx';
import { HABITS } from './reminderWords.ts';
import type { ReminderActions } from './useReminder.ts';

interface OpenQuestionProps {
  reminder: Reminder;
  botName: string;
  isNew: boolean;
  actions: ReminderActions;
}

export function OpenQuestion({ reminder, botName, isNew, actions }: OpenQuestionProps) {
  const { title, text, options, how } = reminder;
  const entrance = isNew && 'motion-safe:animate-reminder-in';
  return (
    <>
      <ReminderTitle key={title}>{title}</ReminderTitle>
      {text && (
        <ReminderText key={text} isNew={isNew}>
          {text}
        </ReminderText>
      )}
      {options.length > 0 && <Answers reminder={reminder} entrance={entrance} onPick={actions.pick} />}
      <div className={cn('mt-8 -ms-8 flex items-center gap-8', entrance)}>
        {!options.length && (
          <SoftButton look="primary" className="ms-8" onClick={actions.answer}>
            Answer
          </SoftButton>
        )}
        <QuietButton onClick={actions.leave}>Not now</QuietButton>
      </div>
      <Habit botName={botName} how={how} entrance={entrance} onChange={actions.remind} />
    </>
  );
}

interface AnswersProps {
  reminder: Reminder;
  entrance: string | false;
  onPick: (choice: string) => void;
}

function Answers({ reminder: { options, pick }, entrance, onPick }: AnswersProps) {
  const favourite = options[pick];
  return (
    <div className={cn('mt-8 flex flex-col', entrance)}>
      {options.map(({ label, note }, place) => (
        <Answer key={place} label={label} note={note} onPick={() => onPick(String(place))} />
      ))}
      {favourite && (
        <Answer label="You choose" note={`I would take ${favourite.label}`} onPick={() => onPick('you')} />
      )}
    </div>
  );
}

function Answer({ label, note, onPick }: { label: string; note?: string; onPick: () => void }) {
  return (
    <button
      type="button"
      onClick={onPick}
      className={cn(
        'flex min-h-48 items-center gap-x-12 gap-y-4 border-0 border-b border-solid border-track-soft px-2 py-8 text-start text-control max-answer:flex-wrap',
        'before:size-10 before:flex-none before:rounded-half before:shadow-answer before:transition-[background-color,box-shadow] before:duration-150 before:ease-[ease]',
        'hover:before:bg-pink hover:before:shadow-answer-near active:before:bg-pink',
      )}
    >
      <b className="min-w-0 font-strong wrap-anywhere">{label}</b>
      {note && (
        <small className="ms-auto max-w-14/25 max-answer:w-full text-end text-note wrap-anywhere text-dim">
          {note}
        </small>
      )}
    </button>
  );
}

interface HabitProps {
  botName: string;
  how: ReminderHabit;
  entrance: string | false;
  onChange: (how: ReminderHabit) => void;
}

function Habit({ botName, how, entrance, onChange }: HabitProps) {
  const { words, next } = HABITS[how] ?? HABITS.once;
  return (
    <p className={cn('m-0 mt-10 text-note leading-20 text-pretty wrap-anywhere text-axis', entrance)}>
      {`When you go quiet, ${botName} reminds you `}
      <button
        type="button"
        onClick={() => onChange(next)}
        className="inline rounded-code p-2 text-pink-soft hover:bg-slot-hover"
      >
        <span
          key={how}
          className="inline-block underline decoration-pink decoration-1 underline-offset-4 motion-safe:animate-reminder-habit"
        >
          {words}
        </span>
      </button>
      .
    </p>
  );
}
