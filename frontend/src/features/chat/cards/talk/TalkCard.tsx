import { useMemo } from 'react';
import type { TalkNote } from '@shared/talks.ts';
import { callBrok } from '@/lib/api.ts';
import { cn } from '@/lib/cn.ts';
import { doneSchema } from '@/lib/saving.ts';
import { clockOf, DAY, isSameDay, isToday, lengthInWords } from '@/lib/times.ts';
import { useSecondPress } from '@/lib/useSecondPress.ts';
import type { ChatAround } from '../../chat.ts';
import type { CardProps } from '../Card.tsx';
import { CardLink } from '../shared/CardLink.tsx';
import { FoundFrame } from '../shared/FoundFrame.tsx';
import { useIsNew } from '../shared/useIsNew.ts';
import { usePresses } from '../shared/usePresses.ts';
import { barsOf, wordsOfLines, type Bar } from './talkBars.ts';
import { TalkRows } from './TalkRows.tsx';
import { TalkWave } from './TalkWave.tsx';
import { useTalkPlayer } from './useTalkPlayer.ts';

const SEEN_AFTER_MS = 6000;
const ONE_LINE = 70;

export function TalkCard({ row, around }: CardProps) {
  const isNew = useIsNew(row.id, row.b.timestampMs, SEEN_AFTER_MS);
  const talk = row.b.message?.talk;
  if (!talk?.lines.length) return null;
  return (
    <FoundFrame isNew={isNew}>
      <ShownTalk {...{ talk, isNew, around }} rowId={row.id} />
    </FoundFrame>
  );
}

function dayOf(time: number) {
  if (isToday(time)) return 'Today';
  if (isSameDay(time, Date.now() - DAY)) return 'Yesterday';
  return new Date(time).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
}

interface ShownTalkProps {
  rowId: string;
  talk: TalkNote;
  isNew: boolean;
  around: ChatAround;
}

function ShownTalk({ rowId, talk, isNew, around }: ShownTalkProps) {
  const { lines, moments, jobs, opensAt } = talk;
  const { bars, perBar } = useMemo(() => barsOf(lines), [lines]);
  const { bar, play, point } = useTalkPlayer(bars, opensAt ?? moments[0]?.line ?? 0, isNew);
  const line = bar?.line ?? 0;
  return (
    <>
      <Opening talk={talk} isShared={perBar > 1} />
      <TalkWave {...{ talk, bars, line }} onPoint={point} onPlay={play} />
      <Sentence talk={talk} bar={bar} />
      <TalkRows {...{ moments, jobs, line, around }} onPlay={play} />
      <Forget rowId={rowId} around={around} />
    </>
  );
}

function Opening({ talk, isShared }: { talk: TalkNote; isShared: boolean }) {
  const { answer, startedAt, endedAt } = talk;
  const length = lengthInWords(startedAt, endedAt);
  if (!answer)
    return (
      <p className="m-0 text-control text-dim">
        You talked for {length}. Every line is {isShared ? 'a few words' : 'one word'}, yours go up and mine
        go down.
      </p>
    );
  return (
    <>
      <p className="m-0 text-lead wrap-anywhere">{answer}</p>
      <p className="m-0 mt-4 text-control text-dim">
        {dayOf(startedAt)} at {clockOf(startedAt)}, you talked for {length}
      </p>
    </>
  );
}

function Sentence({ talk: { lines }, bar }: { talk: TalkNote; bar: Bar | undefined }) {
  const spoken = useMemo(() => wordsOfLines(lines), [lines]);
  const hasLong = lines.some(({ text }) => text.length > ONE_LINE);
  if (!bar) return null;
  const { line, from, to } = bar;
  return (
    <p
      className={cn(
        'm-0 mb-4 flex items-baseline gap-14 text-talk font-medium tracking-ask',
        hasLong ? 'min-h-56' : 'min-h-28',
      )}
    >
      <small className="w-34 flex-none text-detail font-normal text-dim">
        {lines[line]?.who === 'you' ? 'You' : 'Brok'}
      </small>
      <span className="max-h-120 min-w-0 overflow-y-auto wrap-anywhere">
        {(spoken[line] ?? []).map((word, place) => (
          <span key={`${line} ${place}`}>
            <span
              className={cn(
                'talk-word-motion rounded-line',
                place >= to && 'text-talk-ahead',
                place >= from && place < to && 'bg-talk-word shadow-talk-word',
              )}
            >
              {word}
            </span>{' '}
          </span>
        ))}
      </span>
    </p>
  );
}

function Forget({ rowId, around: { bot, tools } }: { rowId: string; around: ChatAround }) {
  const { press, isBusy } = usePresses(tools.note);
  const forget = () => callBrok('talk-forget', { agentId: bot.id, id: rowId }, doneSchema);
  const { pressed, press: pressTwice } = useSecondPress();
  return (
    <CardLink
      className="mt-6 -ms-8"
      disabled={isBusy('forget')}
      onClick={() => pressTwice('forget', () => void press('forget', forget))}
    >
      {pressed ? 'Click again to remove it. Your messages stay' : 'Remove this talk'}
    </CardLink>
  );
}
