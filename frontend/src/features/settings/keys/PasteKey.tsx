import type { RefObject } from 'react';
import { Button } from '@/components/Button.tsx';
import { Fold } from '@/components/Fold.tsx';
import { Icon } from '@/components/Icon.tsx';
import { FoundKey } from './FoundKey.tsx';
import type { PastedKey } from './usePastedKey.ts';

interface PasteKeyProps {
  field: RefObject<HTMLInputElement | null>;
  pasted: PastedKey;
  onSaid: (message: string) => void;
}

export function PasteKey({ field, pasted, onSaid }: PasteKeyProps) {
  const { key, wantedName, service, change, save } = pasted;

  async function paste() {
    const copied = (await navigator.clipboard.readText().catch(() => '')).trim();
    if (copied && !/\s/.test(copied)) return change(copied);
    onSaid('Copy a key first, or type it here');
    field.current?.focus();
  }

  return (
    <div className="mt-24">
      <div className="focus-motion flex h-60 items-center gap-12 rounded-panel bg-popover ps-18 pe-10 shadow-paste focus-within:shadow-field-focus">
        <Icon name="key" className="size-20 text-muted" />
        <input
          ref={field}
          type="password"
          autoComplete="off"
          aria-label="Paste any key"
          placeholder={
            wantedName ? `Paste your ${wantedName} key` : 'Paste any key. Brok works out whose it is.'
          }
          value={key}
          onChange={event => change(event.target.value)}
          onKeyDown={event => event.key === 'Enter' && service && void save()}
          className="min-w-0 flex-1 border-0 bg-transparent text-paste outline-none placeholder:text-dim"
        />
        <Button look={key ? 'quiet' : 'plain'} onClick={() => (key ? change('') : void paste())}>
          {key ? 'Clear' : 'Paste'}
        </Button>
      </div>
      <Fold isOpen={pasted.isLongEnough} isKept>
        <FoundKey pasted={pasted} />
      </Fold>
    </div>
  );
}
