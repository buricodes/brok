import type { Reminder } from '@shared/reminder.ts';
import { TeamFace } from '@/components/TeamFace.tsx';
import { cn } from '@/lib/cn.ts';
import { botIn } from '../../chat.ts';
import type { CardProps } from '../Card.tsx';
import { OpenQuestion } from './OpenQuestion.tsx';
import { QuietButton, ReminderText, ReminderTitle } from './pieces.tsx';
import { timeLater, whatHappensNext } from './reminderWords.ts';
import { useReminder, type ReminderActions } from './useReminder.ts';

const NEW_MS = 6000;
const isJustIn = (at: number) => Date.now() - at < NEW_MS;

export function ReminderCard({ row, around }: CardProps) {
  const reminder = row.b.message?.again;
  const bot = botIn(around, row.b.agentId || around.bot.id);
  const actions = useReminder(bot.id, row.id, around.tools.note);
  if (!reminder) return null;
  const sentAt = row.b.timestampMs || reminder.asked;
  const isNew = isJustIn(sentAt);
  const isOver = reminder.status === 'gone';
  return (
    <div
      className={cn(
        'mt-18 mb-14 block pt-10 pb-2 text-reminder [&_button]:focus-visible:rounded-small [&_button]:focus-visible:outline-2 [&_button]:focus-visible:outline-offset-2 [&_button]:focus-visible:outline-pink-soft',
        isOver && 'opacity-60',
      )}
    >
      {!isOver && <TimePassed words={timeLater(sentAt - reminder.asked)} />}
      <div className="flex items-start gap-14">
        {!isOver && (
          <span className={cn('block size-32 flex-none', isNew && 'motion-safe:animate-peek')}>
            <TeamFace mate={bot} mainBot={around.mainBot} size={32} />
          </span>
        )}
        <div className="max-w-reminder min-w-0 flex-1">
          <Body reminder={reminder} botName={bot.name} isNew={isNew} actions={actions} />
        </div>
      </div>
    </div>
  );
}

const TimePassed = ({ words }: { words: string }) => (
  <div className="mt-4 mb-16 flex items-center gap-14 text-note leading-22 text-axis">
    <i className="h-px flex-1 bg-track-soft" />
    {words}
    <i className="h-px flex-1 bg-track-soft" />
  </div>
);

interface BodyProps {
  reminder: Reminder;
  botName: string;
  isNew: boolean;
  actions: ReminderActions;
}

function Body({ reminder, botName, isNew, actions }: BodyProps) {
  const { status, options, chose = -1 } = reminder;
  if (status === 'ask') return <OpenQuestion {...{ reminder, botName, isNew, actions }} />;
  if (status === 'gone') return <ReminderText isNew={isNew}>{reminder.text}</ReminderText>;
  const isLeft = status === 'left';
  const title = isLeft ? 'Fine, I will leave it' : options[chose]?.label || 'Answered';
  const words = isLeft
    ? 'I will not ask again. Tell me when you want to pick it up.'
    : whatHappensNext(reminder, botName);
  return (
    <>
      <div key={isLeft ? 'left' : 'done'} role="status">
        <ReminderTitle key={title}>{title}</ReminderTitle>
        <ReminderText key={words} isNew={isNew}>
          {words}
        </ReminderText>
      </div>
      {status !== 'done' && (
        <QuietButton className="mt-6 -ms-8" onClick={actions.undo}>
          Undo
        </QuietButton>
      )}
    </>
  );
}
