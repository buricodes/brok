import type { WatchNews } from '@shared/watches.ts';
import { PageButton } from '@/components/PageButton.tsx';
import { callBrok } from '@/lib/api.ts';
import { cn } from '@/lib/cn.ts';
import { openOutside } from '@/lib/openOutside.ts';
import { doneSchema, wordsOf } from '@/lib/saving.ts';
import { dayInWords } from '@/lib/times.ts';
import { useSecondPress } from '@/lib/useSecondPress.ts';
import type { CardProps } from '../Card.tsx';

const NEW_MS = 8000;
const LONG_CHANGE = 34;
const FIRST_DELAY = 260;
const NEXT_DELAY = 60;
const isJustIn = (at: number) => Date.now() - at < NEW_MS;

export function WatchChange({ row, around }: CardProps) {
  const { pressed, press } = useSecondPress();
  const news = row.b.message?.card;
  if (!news || !('added' in news)) return null;
  const isNew = isJustIn(news.at);
  const isOneChange = news.to && news.added.length <= 1;
  const late = isNew && 'motion-safe:animate-watch-late';

  async function stop(id: string) {
    try {
      await callBrok('watch-remove', { id }, doneSchema);
      around.tools.note('Stopped watching');
    } catch (problem) {
      around.tools.note(wordsOf(problem));
    }
  }

  return (
    <div className="flex max-w-full min-w-0 flex-col items-start pt-4 pb-12 text-option">
      <div role="status" className="max-w-560 min-w-0 wrap-anywhere">
        <h4 className={cn('m-0 mb-6 text-note font-medium text-dim', isNew && 'motion-safe:animate-flip')}>
          {`${news.name}, ${news.where}, ${dayInWords(news.at)}`}
        </h4>
        {isOneChange ? <OneChange news={news} isNew={isNew} /> : <Lines news={news} isNew={isNew} />}
        {news.idle && <p className={cn('m-0 mt-6 text-dim', late)}>{news.idle}</p>}
        <div className={cn('mt-16 flex flex-wrap gap-8', late)}>
          {news.url && (
            <PageButton look="main" onClick={() => openOutside(news.url)}>
              Open the page
            </PageButton>
          )}
          <PageButton look="link" onClick={() => press('stop', () => void stop(news.id))}>
            {pressed ? 'Click again to be sure' : 'Stop watching'}
          </PageButton>
        </div>
      </div>
    </div>
  );
}

interface NewsProps {
  news: WatchNews;
  isNew: boolean;
}

function OneChange({ news: { from, to }, isNew }: NewsProps) {
  const isLong = (from + to).length > LONG_CHANGE;
  return (
    <div
      className={cn(
        'flex flex-wrap items-baseline gap-x-14 gap-y-4 font-semibold wrap-anywhere tabular-nums',
        isLong ? 'text-watch-long tracking-helper' : 'text-meeting-name tracking-ideas',
      )}
    >
      {from && (
        <s
          className={cn(
            'relative text-[0.68em] font-normal tracking-[0] text-count no-underline',
            'after:absolute after:-inset-x-2 after:top-54/100 after:h-2 after:origin-left after:rounded-line after:bg-pink',
            isNew && 'motion-safe:after:animate-watch-strike',
          )}
        >
          <span className="unseen whitespace-normal">It was </span>
          {from}
        </s>
      )}
      <b
        style={{ animationDelay: `${FIRST_DELAY}ms` }}
        className={cn('[font-weight:inherit]', isNew && 'motion-safe:animate-watch-news')}
      >
        <span className="unseen whitespace-normal">Now </span>
        {to}
      </b>
    </div>
  );
}

function Lines({ news: { gone, added }, isNew }: NewsProps) {
  const lines = [
    ...gone.map((text, place) => ({ text, place, isGone: true })),
    ...added.map((text, place) => ({ text, place, isGone: false })),
  ];
  return (
    <ul className="m-0 list-none p-0">
      {lines.map(({ text, place, isGone }) => (
        <li
          key={`${isGone} ${place}`}
          style={{ animationDelay: `${FIRST_DELAY + place * NEXT_DELAY}ms` }}
          className={cn(
            'relative py-3 ps-14 wrap-anywhere before:absolute before:top-12 before:left-0 before:h-2 before:w-6 before:rounded-line',
            isGone ? 'text-dim before:bg-run' : 'before:bg-pink-mid',
            isNew && 'motion-safe:animate-watch-news',
          )}
        >
          <span className="unseen whitespace-normal">{isGone ? 'Gone: ' : 'New: '}</span>
          {text}
        </li>
      ))}
    </ul>
  );
}
