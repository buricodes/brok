import type { Ref } from 'react';
import { Icon } from '@/components/Icon.tsx';

const LONGEST = 600;

interface AskFieldProps {
  ref: Ref<HTMLInputElement>;
  isBusy: boolean;
  onAsk: () => void;
}

export function AskField({ ref, isBusy, onAsk }: AskFieldProps) {
  return (
    <form
      onSubmit={event => {
        event.preventDefault();
        onAsk();
      }}
      className="flex items-center gap-12 border-b border-ask transition-[border-color] duration-180 ease-[ease] focus-within:border-pink-soft"
    >
      <input
        ref={ref}
        aria-label="What takes too much of your time"
        placeholder="I keep losing track of my parcels"
        autoComplete="off"
        maxLength={LONGEST}
        className="h-58 min-w-0 flex-1 border-0 bg-transparent p-0 text-find-bot leading-normal font-ask tracking-ask text-text outline-none placeholder:text-count placeholder:opacity-100"
      />
      <button
        aria-label="Find a Bot"
        disabled={isBusy}
        className="grid size-44 flex-none place-items-center rounded-half bg-text text-page transition-[scale] duration-150 ease-out enabled:active:scale-96 disabled:opacity-50"
      >
        <Icon name="forward" className="size-18" />
      </button>
    </form>
  );
}
