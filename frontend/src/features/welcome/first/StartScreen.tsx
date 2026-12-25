import type { FirstJob, SuggestedBot } from '@shared/helpers.ts';
import { finish } from '../desk/moves.ts';
import { botsAtWork } from '../desk/state.ts';
import { Arrow } from '../parts/Arrow.tsx';
import { Button } from '../parts/Button.tsx';
import { FootNote } from '../parts/FootNote.tsx';
import { Title } from '../parts/Title.tsx';
import type { ScreenProps } from '../screenProps.ts';
import { WEEK_PAGE } from '../week/WeekScreen.tsx';
import { connectMail } from './firstJobs.ts';
import { BotAtWork } from './BotAtWork.tsx';
import { headingOf, leadOf, type Worker } from './startWords.ts';

const workerOf = (bot: SuggestedBot, jobs: FirstJob[]): Worker => {
  const job = jobs.find(one => one.id === bot.id);
  return { bot, name: job?.name || bot.name, phase: job?.phase ?? 'waits', step: job?.step ?? '' };
};

export function StartScreen({ desk, state }: ScreenProps) {
  const workers = botsAtWork(state).map(bot => workerOf(bot, state.firstJobs));
  const needsMail = workers.some(worker => worker.phase === 'mail');
  const [plain, serif] = headingOf(workers);
  return (
    <main className={WEEK_PAGE}>
      <Title
        size="found"
        lines={[
          <>
            {`${plain} `}
            <em>{serif}</em>
          </>,
        ]}
      />
      <p data-in="fade" className="mt-14 max-w-welcome-lead text-welcome-lead text-pretty text-nav">
        {leadOf(workers)}
      </p>
      <ul
        data-in="row"
        style={{ '--n': workers.length }}
        className="mt-44 grid grid-cols-[repeat(var(--n),minmax(0,300px))] gap-x-72 max-roomy:mt-20 max-roomy:grid-cols-[minmax(0,1fr)] max-roomy:gap-0"
      >
        {workers.map((worker, place) => (
          <BotAtWork key={worker.bot.id} worker={worker} place={place} />
        ))}
      </ul>
      <div className="mt-auto flex min-h-72 flex-wrap items-center gap-x-14 gap-y-8 pt-26">
        {needsMail ? (
          <>
            <Button look="primary" size="big" isFirstStop onClick={() => void connectMail(desk)}>
              Connect your email
            </Button>
            <Button look="words" onClick={() => void finish(desk)}>
              Later
            </Button>
            <FootNote>They read new mail and write drafts. Only you can send.</FootNote>
          </>
        ) : (
          <>
            <Button look="primary" size="big" isFirstStop onClick={() => void finish(desk)}>
              Open Brok <Arrow />
            </Button>
            <FootNote>Your Bots are on the left. Click one to talk to it.</FootNote>
          </>
        )}
      </div>
    </main>
  );
}
