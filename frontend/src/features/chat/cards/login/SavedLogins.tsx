import type { KeyboardEvent } from 'react';
import type { SavedLogin } from '@shared/askCards.ts';
import { cn } from '@/lib/cn.ts';
import { historyOf } from './loginWords.ts';

const STEPS: Record<string, number> = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 };

interface SavedLoginsProps {
  logins: SavedLogin[];
  picked: string;
  onPick: (id: string) => void;
}

export function SavedLogins({ logins, picked, onPick }: SavedLoginsProps) {
  function move(event: KeyboardEvent<HTMLElement>, place: number) {
    const step = STEPS[event.key];
    if (!step) return;
    event.preventDefault();
    const next = (place + step + logins.length) % logins.length;
    const button = event.currentTarget.parentElement?.children[next];
    if (button instanceof HTMLElement) button.focus();
    onPick(logins[next]?.id ?? picked);
  }
  return (
    <div role="radiogroup" aria-label="Which login" className="mt-12">
      {logins.map((login, place) => {
        const isPicked = login.id === picked;
        return (
          <button
            key={login.id}
            type="button"
            role="radio"
            aria-checked={isPicked}
            tabIndex={isPicked ? 0 : -1}
            onClick={() => onPick(login.id)}
            onKeyDown={event => move(event, place)}
            className="grid min-h-54 w-full grid-cols-[20px_minmax(0,1fr)] items-center gap-14 border-0 border-b border-solid border-track-soft text-start"
          >
            <i
              className={cn(
                'size-16 rounded-half transition-shadow duration-200 ease-out',
                isPicked ? 'shadow-radio-chosen' : 'shadow-radio',
              )}
            />
            <span>
              <b className="block overflow-hidden text-option leading-19 font-strong text-ellipsis">
                {login.user}
              </b>
              <small className="text-note text-dim">{historyOf(login)}</small>
            </span>
          </button>
        );
      })}
    </div>
  );
}
