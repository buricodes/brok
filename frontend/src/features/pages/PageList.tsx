import { useRef, type SubmitEvent } from 'react';
import type { BotLook } from '@shared/usage.ts';
import { Face } from '@/components/Face.tsx';
import { ProblemNote } from '@/components/ProblemNote.tsx';
import { SoftButton } from '@/components/SoftButton.tsx';
import { usePages } from '@/lib/usePages.ts';
import { PageTile } from './PageTile.tsx';
import { WaitingPages } from './WaitingPages.tsx';

const EXAMPLES = [
  ['My week', 'Make me a page that shows my week: what is planned, what is still open and what is done.'],
  [
    'What my Bots do',
    'Make me a page that shows what every Bot is working on, their routines and what they spent this month.',
  ],
  ['A plan', 'Make me a page with a plan I can tick off. Ask me first what it is for.'],
  [
    'A comparison',
    'Make me a page that compares a few options side by side. Ask me first what I am choosing between.',
  ],
] as const;

interface PageListProps {
  bots: BotLook[];
  mainBot: string;
  onOpen: (id: string) => void;
  onAsk: (words: string) => void;
}

export function PageList({ bots, mainBot, onOpen, onAsk }: PageListProps) {
  const { data, error } = usePages();
  return (
    <div className="mx-auto max-w-library px-24 pb-48 [&_:focus-visible]:outline-2 [&_:focus-visible]:outline-offset-4 [&_:focus-visible]:outline-pink-soft">
      <div className="mb-4 text-page-title leading-22 font-semibold">Pages</div>
      <div className="mb-18 text-control leading-22 text-text-quiet">
        Things your Bots make for you: dashboards, plans, slides, small tools.
      </div>
      <AskForPage onAsk={onAsk} />
      <div className="ms-6 mt-6 flex flex-wrap gap-x-4">
        {EXAMPLES.map(([name, words]) => (
          <button
            key={name}
            type="button"
            onClick={() => onAsk(words)}
            className="example-motion min-h-32 rounded-field px-10 text-action leading-22 font-medium text-muted hover:text-brightest active:scale-96"
          >
            {name}
          </button>
        ))}
      </div>
      {!data && (error ? <ProblemNote message={error.message} /> : <WaitingPages />)}
      {!!data?.list.length && (
        <div className="mt-30 grid grid-cols-[repeat(auto-fill,minmax(min(280px,100%),1fr))] gap-x-24 gap-y-30">
          {data.list.map((page, place) => (
            <PageTile
              key={page.id}
              page={page}
              place={place}
              bots={bots}
              mainBot={mainBot}
              onOpen={() => onOpen(page.id)}
            />
          ))}
        </div>
      )}
      {data && !data.list.length && <NoPages bot={bots.find(({ id }) => id === mainBot)} />}
    </div>
  );
}

function AskForPage({ onAsk }: { onAsk: (words: string) => void }) {
  const field = useRef<HTMLInputElement>(null);
  function ask(event: SubmitEvent) {
    event.preventDefault();
    const wanted = field.current?.value.trim();
    if (wanted) onAsk(`Make me a page: ${wanted}`);
    else field.current?.focus();
  }
  return (
    <form
      onSubmit={ask}
      className="mt-4 flex h-48 items-center gap-10 rounded-write bg-raised ps-18 pe-8 transition-shadow duration-150 ease-[ease] focus-within:shadow-search"
    >
      <input
        ref={field}
        aria-label="What page do you want?"
        placeholder="Say what you want to see"
        autoComplete="off"
        className="h-44 min-w-0 flex-1 border-0 bg-transparent text-control leading-22 text-text outline-none! placeholder:text-axis"
      />
      <SoftButton type="submit" look="primary">
        Ask Brok
      </SoftButton>
    </form>
  );
}

function NoPages({ bot }: { bot: BotLook | undefined }) {
  return (
    <div className="mx-auto mt-72 flex max-w-340 flex-col items-center gap-4 text-center">
      {bot && <Face bot={bot} mainBot={bot.id} size={56} />}
      <b className="mt-14 font-semibold">No pages yet</b>
      <p className="m-0 text-option text-pretty text-dim">
        Ask for something you want to look at more than once. It stays here and keeps itself up to date.
      </p>
    </div>
  );
}
