import { useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn.ts';
import { Actions, Note, PressButton, Title } from './parts.tsx';
import type { FreshStart } from './useFreshStart.ts';

interface AskProps {
  name: string;
  fresh: FreshStart;
  onCancel: () => void;
}

export function Ask({ name, fresh, onCancel }: AskProps) {
  const { plan, isAlone, isWorking, problem } = fresh;
  const keepsLogins = !!plan?.shared && !isAlone;
  return (
    <div>
      <Title>{`Start ${name}’s computer fresh?`}</Title>
      <Note>
        Good when a page went wrong, a login is stuck, or you do not trust what is on it any more. This cannot
        be undone.
      </Note>
      <div className="mt-26 grid grid-cols-[minmax(0,1fr)] gap-20 fresh-wide:grid-cols-2 fresh-wide:gap-36">
        <Things
          title="Goes away"
          icon={<Mark line="M7 7l10 10M17 7L7 17" className="text-goes-away" />}
          things={[
            'Open pages and downloads',
            `Programs ${name} installed`,
            ...(keepsLogins ? [] : ['Logins made on this computer']),
          ]}
        />
        <Things
          title="Stays"
          icon={<Mark line="M5 12.5l4.500 4.500L19 7.500" className="text-stays" />}
          things={[
            'Your chat, memories and skills',
            'Everything in your Library',
            keepsLogins ? 'Its routines, and the logins your Bots share' : 'Its routines',
          ]}
        />
      </div>
      {problem ? (
        <Warning role="alert">{problem}</Warning>
      ) : (
        isWorking && (
          <Warning role="status">{`${name} is working. Stop the job first, then start fresh.`}</Warning>
        )
      )}
      <Actions>
        {isWorking ? (
          <StopButton name={name} onStop={fresh.stopJob} />
        ) : (
          <PressButton look="primary" disabled={!plan?.can} onClick={fresh.startFresh}>
            Start fresh
          </PressButton>
        )}
        <PressButton onClick={onCancel}>Cancel</PressButton>
        {plan?.shared && (
          <button
            type="button"
            aria-pressed={isAlone}
            onClick={fresh.toggleAlone}
            className={cn(
              'level-motion min-h-32 rounded-button px-8 text-detail font-medium hover:text-brightest active:scale-96',
              isAlone ? 'text-pink-soft' : 'text-muted',
            )}
          >
            {isAlone ? 'Shared logins will be left out too' : 'Leave shared logins out too'}
          </button>
        )}
      </Actions>
      {isAlone && (
        <Note isFarther>
          {`${name} then signs in by itself, and its logins stay on its own computer. You can change that in Settings, Bots.`}
        </Note>
      )}
    </div>
  );
}

function StopButton({ name, onStop }: { name: string; onStop: () => Promise<void> }) {
  const [isPressed, setIsPressed] = useState(false);
  return (
    <PressButton
      disabled={isPressed}
      onClick={() => {
        setIsPressed(true);
        void onStop();
      }}
    >
      {`Stop ${name}`}
    </PressButton>
  );
}

const Warning = ({ role, children }: { role: 'alert' | 'status'; children: string }) => (
  <p role={role} className="m-0 mt-18 text-level-ask">
    {children}
  </p>
);

const Mark = ({ line, className }: { line: string; className: string }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={cn('mt-2.5 size-15 flex-none', className)}
  >
    <path d={line} />
  </svg>
);

const Things = ({ title, icon, things }: { title: string; icon: ReactNode; things: string[] }) => (
  <section>
    <h2 className="m-0 mb-6 text-detail font-semibold">{title}</h2>
    <ul className="m-0 list-none p-0">
      {things.map((thing, place) => (
        <li key={place} className="flex gap-10 border-b border-rule py-7 motion-safe:animate-fresh-thing">
          {icon}
          <span className="min-w-0 wrap-anywhere">{thing}</span>
        </li>
      ))}
    </ul>
  </section>
);
