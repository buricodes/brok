import type { XMessage } from '@shared/xMessage.ts';
import { cn } from '@/lib/cn.ts';
import type { CardProps } from '../Card.tsx';
import type { ChatAround } from '../../chat.ts';
import { ArrivingText } from '../shared/ArrivingText.tsx';
import { FoundFrame } from '../shared/FoundFrame.tsx';
import { OutsidePhoto } from '../shared/OutsidePhoto.tsx';
import { useIsNew } from '../shared/useIsNew.ts';
import { MessageActions } from './MessageActions.tsx';
import { useXMessage } from './useXMessage.ts';

const SEEN_AFTER_MS = 900;

export function XMessageCard({ row, around }: CardProps) {
  const isNew = useIsNew(row.id, row.b.timestampMs, SEEN_AFTER_MS);
  const message = row.b.message?.dm;
  if (!message) return null;
  return (
    <FoundFrame isNew={isNew}>
      <PrivateMessage key={row.id} {...{ message, around, isNew }} />
    </FoundFrame>
  );
}

interface PrivateMessageProps {
  message: XMessage;
  around: ChatAround;
  isNew: boolean;
}

function PrivateMessage({ message, around, isNew }: PrivateMessageProps) {
  const tools = useXMessage(message, around);
  const { status, theirs } = message;
  return (
    <section aria-label={`Private message to ${message.name}`} className="flex max-w-talk flex-col gap-6">
      <Person message={message} />
      {theirs.map((words, place) => (
        <p
          key={place}
          className="m-0 w-fit max-w-their-words rounded-bubble bg-fill-faint px-13 py-8 text-message wrap-anywhere whitespace-pre-wrap text-muted"
        >
          {words}
        </p>
      ))}
      <div
        className={cn(
          'draft-motion w-full max-w-draft self-end rounded-bubble bg-draft px-14 py-10',
          (status === 'wait' || status === 'sending') && 'opacity-55',
        )}
      >
        <ArrivingText
          text={tools.text}
          look="text-message text-draft-text"
          boxLook="max-h-mail placeholder:text-draft-text"
          isNew={isNew}
          isWaiting={tools.isBusy('tone')}
          isLocked={tools.isLocked}
          onWrite={tools.write}
        />
      </div>
      <MessageActions message={message} tools={tools} bot={around.bot} />
    </section>
  );
}

const Person = ({ message: { name, handle, picture } }: Pick<PrivateMessageProps, 'message'>) => (
  <div className="mb-4 flex min-w-0 items-center gap-12">
    <OutsidePhoto address={picture} name={name} className="size-34 flex-none rounded-half" />
    <p className="m-0 flex min-w-0 flex-wrap items-baseline gap-x-6 text-body">
      <b title={name} className="max-w-full min-w-0 truncate font-semibold">
        {name}
      </b>
      <span className="text-dim">{`@${handle}, private message on X`}</span>
    </p>
  </div>
);
