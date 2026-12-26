import type { MouseEvent, RefObject } from 'react';
import { mailAccountsSchema } from '@shared/mailCard.ts';
import { contextMenus } from '@/components/contextMenu/ContextMenus.ts';
import { Icon } from '@/components/Icon.tsx';
import { callBrok } from '@/lib/api.ts';
import { cn } from '@/lib/cn.ts';
import { CardLink } from '../shared/CardLink.tsx';
import { namesIn, peopleIn } from './mailWords.ts';
import { SenderPicture } from './SenderPicture.tsx';
import type { MailTools } from './useMail.ts';

const MENU_GAP = 4;
const FIELD =
  'h-30 max-w-full min-w-0 field-sizing-content rounded-pill border-0 bg-person px-12 text-control text-text outline-none placeholder:text-dim focus:bg-ask';

interface MailHeadProps {
  from: string;
  tools: MailTools;
  toLine: RefObject<HTMLInputElement | null>;
}

export function MailHead({ from, tools, toLine }: MailHeadProps) {
  const { words, write, isToOpen, hasCopyLine, isLocked } = tools;
  return (
    <div className="flex flex-wrap items-center gap-8 text-control text-dim">
      <span aria-hidden="true">To</span>
      {isToOpen ? (
        <input
          ref={toLine}
          aria-label="To"
          value={words.to}
          readOnly={isLocked}
          onFocus={tools.openTo}
          onBlur={tools.closeTo}
          onChange={event => write('to', event.target.value)}
          placeholder="name@example.com"
          autoComplete="off"
          spellCheck={false}
          className={cn(FIELD, 'min-w-200')}
        />
      ) : (
        <People line={words.to} onOpen={tools.openTo} />
      )}
      {hasCopyLine ? (
        <span className="flex max-w-full min-w-0 flex-wrap gap-8 animate-lift-quick">
          <CopyLine name="cc" label="Cc" tools={tools} />
          <CopyLine name="bcc" label="Bcc" placeholder="Bcc, unseen" tools={tools} />
        </span>
      ) : (
        <CardLink onClick={tools.showCopyLine} className="-mx-4">
          Cc, Bcc
        </CardLink>
      )}
      <FromMenu from={from} onChoose={tools.changeFrom} />
    </div>
  );
}

const People = ({ line, onOpen }: { line: string; onOpen: () => void }) => (
  <button
    type="button"
    aria-label={`To ${namesIn(line)}, change`}
    onClick={onOpen}
    className="flex max-w-full min-w-0 flex-wrap gap-6"
  >
    {peopleIn(line).map(({ name, address }, place) => (
      <span
        key={`${address}${place}`}
        title={address}
        className="press-motion inline-flex h-30 max-w-full items-center gap-7 rounded-pill bg-person ps-4 pe-11 font-medium text-text hover:bg-ask"
      >
        <SenderPicture key={address} look="chip" name={name} address={address} />
        <span className="truncate">{name || address}</span>
      </span>
    ))}
  </button>
);

interface CopyLineProps {
  name: 'cc' | 'bcc';
  label: string;
  placeholder?: string;
  tools: MailTools;
}

const CopyLine = ({ name, label, placeholder = label, tools }: CopyLineProps) => (
  <span className="flex max-w-full min-w-0 items-center gap-6">
    {tools.words[name] && <span aria-hidden="true">{label}</span>}
    <input
      aria-label={label}
      value={tools.words[name]}
      readOnly={tools.isLocked}
      onChange={event => tools.write(name, event.target.value)}
      placeholder={placeholder}
      autoComplete="off"
      spellCheck={false}
      autoFocus={name === 'cc' && tools.isCopyLineNew}
      className={cn(FIELD, 'min-w-120')}
    />
  </span>
);

interface FromMenuProps {
  from: string;
  onChoose: (address: string) => Promise<void>;
}

function FromMenu({ from, onChoose }: FromMenuProps) {
  async function open({ currentTarget }: MouseEvent<HTMLElement>) {
    const { left, bottom } = currentTarget.getBoundingClientRect();
    const { addresses } = await callBrok('mail-accounts', {}, mailAccountsSchema);
    contextMenus.open({
      x: left,
      y: bottom + MENU_GAP,
      title: 'Send from',
      items: addresses.map(address => ({
        label: address,
        icon: address === from ? 'tick' : 'send',
        run: () => address !== from && onChoose(address),
      })),
    });
  }
  return (
    <span className="flex max-w-full min-w-0 items-center gap-6">
      from
      <button
        type="button"
        aria-label={`Sent from ${from}, change`}
        aria-haspopup="menu"
        onClick={event => void open(event).catch(() => undefined)}
        className="flex h-30 min-w-0 items-center gap-3 rounded-segment text-text hover:text-brightest"
      >
        <span className="truncate">{from}</span>
        <Icon name="chevron" className="size-14 flex-none text-dim" />
      </button>
    </span>
  );
}
