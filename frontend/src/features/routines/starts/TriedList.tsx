import type { ReactNode } from 'react';
import type { Routine, TriedEmail } from '@shared/routines.ts';
import { Face } from '@/components/Face.tsx';
import { cn } from '@/lib/cn.ts';
import { momentInWords } from '@/lib/times.ts';
import { usePageTools } from '../tools.ts';
import { isCallAbout, nameOfSender } from './startWords.ts';
import type { Start } from './useStart.ts';

const ROW =
  'grid min-h-52 items-center gap-14 border-b border-rule transition-[color] duration-260 ease-[ease]';
const EMAIL = 'grid-cols-[34px_minmax(0,1fr)_84px] roomy:grid-cols-[34px_190px_minmax(0,1fr)_104px]';
const TIME = 'text-end text-note leading-20 text-axis tabular-nums';

export function TriedEmails({ emails, agentId }: { emails: TriedEmail[]; agentId: string }) {
  return (
    <div className="max-h-[min(52vh,470px)] overflow-auto overscroll-contain">
      {emails.map(({ id, from, subject, at, file, hit }) => {
        const sender = nameOfSender(from ?? '');
        return (
          <div key={id} className={cn(ROW, EMAIL, hit ? 'text-text' : 'text-more')}>
            <Starter letter={[...sender][0]?.toUpperCase() ?? '?'} agentId={agentId} isHit={hit} />
            <span title={from ?? ''} className="truncate">
              {sender}
            </span>
            <span
              title={subject ?? ''}
              className={cn(
                'truncate max-roomy:col-start-2 max-roomy:row-start-2 max-roomy:-mt-12 max-roomy:pb-8',
                hit && 'font-strong',
              )}
            >
              {file && <Clip />}
              {subject}
            </span>
            <time className={TIME}>{momentInWords(at ?? 0)}</time>
          </div>
        );
      })}
    </div>
  );
}

export function TriedCalls({ start, calls }: { start: Start; calls: Routine['look']['calls'] }) {
  return calls.map(({ at, text }, place) => {
    const isHit = isCallAbout(start.when, text);
    return (
      <div
        key={place}
        className={cn(ROW, 'grid-cols-[34px_minmax(0,1fr)_104px]', isHit ? 'text-text' : 'text-more')}
      >
        <Starter letter="↓" agentId={start.agentId} isHit={isHit} />
        <span title={text} className="truncate">
          {text}
        </span>
        <time className={TIME}>{momentInWords(at)}</time>
      </div>
    );
  });
}

interface StarterProps {
  letter: ReactNode;
  agentId: string;
  isHit: boolean;
}

function Starter({ letter, agentId, isHit }: StarterProps) {
  const { botOf, mainBot } = usePageTools();
  return (
    <div className="relative size-30">
      <em
        aria-hidden="true"
        className={cn(
          'sender-motion absolute inset-0 rounded-half bg-letter text-center text-sender font-semibold text-caption not-italic',
          isHit && 'scale-80 opacity-0',
        )}
      >
        {letter}
      </em>
      <Face
        bot={botOf(agentId)}
        mainBot={mainBot}
        size={30}
        className={cn('sender-face-motion absolute inset-0', !isHit && 'scale-60 opacity-0')}
      />
    </div>
  );
}

const Clip = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    role="img"
    aria-label="Has a file"
    className="me-7 inline-block align-[-3px]"
  >
    <path d="M20 11l-8.500 8.500a5 5 0 0 1-7-7L13 4a3.400 3.400 0 0 1 4.800 4.800L9.500 17a1.700 1.700 0 0 1-2.400-2.400L15 7" />
  </svg>
);
