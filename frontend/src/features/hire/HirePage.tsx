import { useEffect, useRef } from 'react';
import { WordButton } from '@/components/WordButton.tsx';
import { AskField } from './AskField.tsx';
import { Found } from './Found.tsx';
import { Ideas } from './Ideas.tsx';
import type { RowActs } from './HelperRow.tsx';
import { useHire } from './useHire.ts';

interface HirePageProps {
  nameOf: (botId: string) => string | undefined;
  onTeamChanged: () => Promise<unknown>;
  onSaid: (message: string) => void;
  onOpenChat: (botId: string) => void;
  onSayHello: (botId: string) => void;
  onTalkItOver: (text: string) => void;
  onMakeOne: () => void;
  onSeeReady: () => void;
  onNewRoom: () => void;
}

export function HirePage({ nameOf, onTeamChanged, onSaid, onTalkItOver, ...props }: HirePageProps) {
  const field = useRef<HTMLInputElement>(null);
  const hire = useHire({ onTeamChanged, onSaid });
  useEffect(() => field.current?.focus({ preventScroll: true }), []);

  const typed = () => field.current?.value.trim() ?? '';
  function find() {
    if (typed()) hire.find(typed());
    else field.current?.focus();
  }
  const acts: RowActs = {
    nameOf,
    added: hire.added,
    adding: hire.adding,
    onAdd: hire.add,
    onUndo: hire.undo,
    onOpenChat: props.onOpenChat,
    onSayHello: props.onSayHello,
  };

  return (
    <div className="mx-auto max-w-hire px-24 pb-56 text-control leading-21 [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-offset-2 [&_button:focus-visible]:outline-pink-soft">
      <div className="mb-4 text-page-title leading-[inherit] font-semibold">Who do you need?</div>
      <div className="mb-18 text-text-quiet">
        Say what takes too much of your time, and Brok finds the right Bot or makes one.
      </div>
      <AskField ref={field} isBusy={hire.isThinking} onAsk={find} />
      <div aria-live="polite">
        <Found hire={hire} acts={acts} onTalkItOver={() => onTalkItOver(typed())} />
      </div>
      <h2 className="mt-34 mb-6 text-control leading-[inherit] font-semibold">
        From what you asked Brok lately
      </h2>
      <div>
        <Ideas hire={hire} acts={acts} />
      </div>
      <div className="mt-22 -ml-8 flex flex-wrap gap-x-14 gap-y-4">
        <WordButton size="tall" onClick={props.onMakeOne}>
          Make one yourself
        </WordButton>
        <WordButton size="tall" onClick={props.onSeeReady}>
          See ready made Bots
        </WordButton>
        <WordButton size="tall" onClick={props.onNewRoom}>
          New group room
        </WordButton>
      </div>
    </div>
  );
}
