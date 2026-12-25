import type { SuggestedBot } from '@shared/helpers.ts';
import { cn } from '@/lib/cn.ts';
import { colorOfBot } from '@/lib/faces/colors.ts';
import { goTo } from '../desk/moves.ts';
import type { Week } from '../desk/state.ts';
import { Arrow } from '../parts/Arrow.tsx';
import { Button } from '../parts/Button.tsx';
import { FootNote } from '../parts/FootNote.tsx';
import { Title } from '../parts/Title.tsx';
import type { ScreenProps } from '../screenProps.ts';
import { addBots } from '../week/actions.ts';
import { WEEK_PAGE } from '../week/WeekScreen.tsx';
import { namesTogether, NUMBERS, quoteOf } from '../week/words.ts';
import { HelperRow } from './HelperRow.tsx';
import { Seeking } from './Seeking.tsx';

function addWords(bots: SuggestedBot[], kept: SuggestedBot[]) {
  if (!kept.length) return 'Start with Brok';
  if (kept.length === bots.length && bots.length > 1)
    return `Add ${bots.length === 2 ? 'both' : 'all three'}`;
  return `Add ${namesTogether(kept.map(bot => bot.name))}`;
}

function Quote({ week, bots }: { week: Week; bots: SuggestedBot[] }) {
  const pieces = quoteOf(week, bots);
  if (!pieces.length) return null;
  return (
    <p
      data-in="fade"
      className="mt-16 max-w-welcome-quote text-welcome-quote text-pretty wrap-anywhere text-nav"
    >
      {pieces.map(({ text, bot }, place) =>
        bot ? (
          <span
            key={bot.id}
            data-quoted={bot.id}
            style={{ textDecorationColor: colorOfBot(bot.color) }}
            className={cn(
              'text-text underline decoration-[2.5px] underline-offset-6 transition-opacity duration-180 [text-decoration-skip-ink:none]',
              !week.on[bot.id] && 'opacity-50',
            )}
          >
            {text}
          </span>
        ) : (
          <span key={place}>{text}</span>
        ),
      )}
    </p>
  );
}

export function HelpersScreen({ desk, state }: ScreenProps) {
  const { week } = state;
  if (week.isBusy) return <Seeking state={state} />;
  const bots = week.list ?? [];
  const kept = bots.filter(bot => week.on[bot.id]);
  const who = bots.length === 1 ? bots[0]?.name : `These ${NUMBERS[bots.length]?.toLowerCase()}`;
  const flip = (id: string) => desk.changeWeek({ on: { ...week.on, [id]: !week.on[id] } });
  return (
    <main className={WEEK_PAGE}>
      <Title
        size="found"
        lines={[
          <>
            {`${who} could `}
            <em>take that on.</em>
          </>,
        ]}
      />
      <Quote week={week} bots={bots} />
      <div className="mt-26 border-t border-road">
        {bots.map(bot => (
          <HelperRow
            key={bot.id}
            bot={bot}
            isOn={!!week.on[bot.id]}
            isOpen={week.open === bot.id}
            onOpen={() => desk.changeWeek({ open: week.open === bot.id ? '' : bot.id })}
            onFlip={() => flip(bot.id)}
          />
        ))}
      </div>
      <div className="mt-auto flex min-h-72 flex-wrap items-center gap-x-14 gap-y-8 pt-26">
        <Button
          look="primary"
          size="big"
          isFirstStop
          disabled={week.isAdding}
          onClick={() => void addBots(desk)}
        >
          {addWords(bots, kept)} <Arrow />
        </Button>
        <Button look="words" onClick={() => void goTo(desk, 'week')}>
          Change what I said
        </Button>
        <FootNote>They work when you ask, or at times you agree. You can change names and faces.</FootNote>
      </div>
    </main>
  );
}
