import { useState } from 'react';
import { LONGEST_NEWS, type NewsNote } from '@shared/postedCards.ts';
import { Slider } from '@/components/Slider.tsx';
import { callBrok } from '@/lib/api.ts';
import { cn } from '@/lib/cn.ts';
import { doneSchema } from '@/lib/saving.ts';
import type { ChatAround } from '../../chat.ts';
import type { CardProps } from '../Card.tsx';
import { CardButton } from '../shared/CardButton.tsx';
import { CardLink } from '../shared/CardLink.tsx';
import { FoundFrame } from '../shared/FoundFrame.tsx';
import { useChanged } from '../shared/useChanged.ts';
import { usePresses } from '../shared/usePresses.ts';
import { LENGTHS, secondsToRead, shownOf, weekOf } from './newsWords.ts';

export function NewsCard({ row, around }: CardProps) {
  const news = row.b.message?.news;
  if (!news?.items.length) return null;
  return (
    <FoundFrame>
      <ShownNews rowId={row.id} writtenAt={row.b.timestampMs ?? 0} {...{ news, around }} />
    </FoundFrame>
  );
}

interface ShownNewsProps {
  rowId: string;
  writtenAt: number;
  news: NewsNote;
  around: ChatAround;
}

function ShownNews({ rowId, writtenAt, news, around: { bot, tools } }: ShownNewsProps) {
  const [level, setLevel] = useState(news.level);
  const isNews = useChanged(level);
  const { press, isBusy } = usePresses(tools.note);
  const keep = (wanted: number | null) =>
    press('keep', () => callBrok('news-length', { agentId: bot.id, id: rowId, level: wanted }, doneSchema));
  const isOpen = !news.isSettled || level !== news.level;
  return (
    <div className="max-w-news">
      <ul className="m-0 list-none p-0">
        {news.items.map((item, place) => (
          <li key={place} className="news-dot relative mb-10 ps-16 text-body wrap-anywhere">
            <b className="font-semibold">{item.headline}</b>
            {shownOf(item, place, level).map(sentence => (
              <span
                key={sentence}
                className={cn('text-muted', isNews && 'motion-safe:animate-news-line')}
              >{` ${sentence}`}</span>
            ))}
          </li>
        ))}
      </ul>
      <div className="mt-14 grid w-fit max-w-full grid-cols-news-length items-center gap-x-12 text-small text-dim">
        <span>Short</span>
        <Slider
          label="How long your news should be"
          aria-valuetext={LENGTHS[level] ?? ''}
          tone="pink"
          min={0}
          max={LONGEST_NEWS}
          value={level}
          onSlide={setLevel}
          onChange={setLevel}
          className="w-full"
        />
        <span>Everything</span>
        <span className="text-pink-soft tabular-nums">
          {secondsToRead(news.items, level)} seconds to read
        </span>
      </div>
      <div className="mt-10 flex min-h-32 flex-wrap items-center gap-8">
        {isOpen ? (
          <>
            <CardButton look="primary" disabled={isBusy('keep')} onClick={() => void keep(level)}>
              Like this every day
            </CardButton>
            {!news.isSettled && (
              <CardLink disabled={isBusy('keep')} onClick={() => void keep(null)}>
                Not now
              </CardLink>
            )}
          </>
        ) : (
          <LengthKept news={news} />
        )}
      </div>
      <Week writtenAt={writtenAt} learnt={news.learnt} />
    </div>
  );
}

const LengthKept = ({ news: { learnt } }: { news: NewsNote }) =>
  learnt.length > 0 && <span className="text-small text-dim">I keep to the length you chose.</span>;

function Week({ writtenAt, learnt }: { writtenAt: number; learnt: NewsNote['learnt'] }) {
  const days = weekOf(writtenAt, learnt);
  if (!days.some(day => day.learnt)) return null;
  return (
    <ol aria-label="What I learnt this week" className="m-0 mt-16 flex list-none p-0">
      {days.map(day => (
        <li
          key={day.name}
          className={cn(
            'week-day relative min-w-0 flex-1 pt-18 text-label text-count',
            day.isToday && 'week-day-today text-text',
            day.learnt && 'week-day-learnt',
          )}
        >
          {day.name}
          {day.learnt && <small className="block pe-12 text-label text-muted">{day.learnt}</small>}
        </li>
      ))}
    </ol>
  );
}
