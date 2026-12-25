import type { ReactNode } from 'react';
import type { WorkingBot } from '@shared/notch.ts';
import { AskTitle } from '../asks/AskTitle.tsx';
import { clockOf, elapsedSince } from '../parts/times.ts';
import { botOf, colorIn } from '../state/bots.ts';
import { useNotch } from '../state/useNotch.ts';
import { botInKey } from './peekWords.ts';

const What = ({ children }: { children: ReactNode }) => <span className="what">{children}</span>;
const Aside = ({ children }: { children: ReactNode }) => <span className="t">{children}</span>;
const lowered = (step: string) => step.charAt(0).toLowerCase() + step.slice(1);

export function PeekWords({ about }: { about: string }) {
  const { news, pending, card } = useNotch();
  const id = botInKey(about);
  if (id) return <BotWords id={id} />;
  switch (about) {
    case 'needs':
      return (
        <>
          <What>{pending[0] && <AskTitle item={pending[0]} />}</What>
          {pending.length > 1 && <Aside>and {pending.length - 1} more</Aside>}
        </>
      );
    case 'new':
      return <NewWords />;
    case 'next':
      return news.next && <NextWords next={news.next} />;
    default:
      return <What>{card?.title}</What>;
  }
}

function BotWords({ id }: { id: string }) {
  const { news, pending } = useNotch();
  const asked = pending.find(({ botId }) => botId === id);
  const job = news.working.find(bot => bot.id === id);
  if (asked)
    return (
      <What>
        <AskTitle item={asked} />
      </What>
    );
  return job && <JobWords job={job} />;
}

function JobWords({ job }: { job: WorkingBot }) {
  const { news, time } = useNotch();
  const { name, word, step, startedAt } = job;
  const color = `color-mix(in srgb, ${colorIn(news, job)} 68%, #fff)`;
  return (
    <>
      <What>
        {name} is{' '}
        <span className="sf" style={{ color }}>
          {word}
        </span>
        {step && step !== 'Thinking' && <span className="more">, {lowered(step)}</span>}
      </What>
      <Aside>{elapsedSince(startedAt, time).replace(/m$/, ' min')}</Aside>
    </>
  );
}

function NewWords() {
  const { news, unread } = useNotch();
  const [item] = news.ready;
  if (!item) return <What>{unread} new in your inbox</What>;
  return (
    <>
      <What>{item.title}</What>
      <Aside>{item.botName}</Aside>
    </>
  );
}

function NextWords({ next: { botId, name, at } }: { next: { botId: string; name: string; at: number } }) {
  const { news, time } = useNotch();
  return (
    <>
      <What>
        {botOf(news, botId).name} runs {name}
      </What>
      <Aside>{clockOf(at, time)}</Aside>
    </>
  );
}
