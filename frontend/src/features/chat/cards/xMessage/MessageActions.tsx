import type { ReactNode } from 'react';
import type { MessageTone, XMessage } from '@shared/xMessage.ts';
import { cn } from '@/lib/cn.ts';
import { clockOf } from '@/lib/times.ts';
import type { ChatBot } from '../../chat.ts';
import { CardButton } from '../shared/CardButton.tsx';
import { DoneIcon } from '../shared/CardIcons.tsx';
import { CardLink } from '../shared/CardLink.tsx';
import { Fault, SmallNote } from '../shared/CardWords.tsx';
import { UndoButton } from './UndoButton.tsx';
import type { XMessageTools } from './useXMessage.ts';

const TONES: [MessageTone, string][] = [
  ['shorter', 'Shorter'],
  ['mine', 'Like you write'],
  ['friendlier', 'Friendlier'],
];
const NEEDS_COMPUTER = ['out', 'check', 'who'];

interface MessageActionsProps {
  message: XMessage;
  tools: XMessageTools;
  bot: ChatBot;
}

const Line = ({ children }: { children: ReactNode }) => (
  <div className="mt-4 flex min-h-32 flex-wrap items-center justify-end gap-x-8 gap-y-6">{children}</div>
);
const Quiet = ({ children }: { children: ReactNode }) => (
  <span role="status" className="flex items-center gap-6 text-detail text-dim">
    {children}
  </span>
);

export function MessageActions({ message, tools, bot }: MessageActionsProps) {
  const { status, sentAt, sendAt = 0, waitMs = 0, isQueued } = message;
  if (status === 'edit') return <Editing {...{ message, tools, bot }} />;
  if (status === 'unsure') return <Unsure message={message} tools={tools} />;
  if (status === 'wait')
    return (
      <Line>
        <Quiet>
          {isQueued
            ? `Goes out once ${bot.name}’s browser is free`
            : `Goes out in ${Math.round(waitMs / 1000)} seconds`}
        </Quiet>
        <UndoButton
          key={sendAt}
          endsAt={sendAt}
          waitMs={waitMs}
          onClick={tools.undo}
          disabled={tools.isBusy('undo')}
        />
      </Line>
    );
  return (
    <Line>
      <Quiet>
        {status === 'sent' ? (
          <>
            <DoneIcon size={14} className="flex-none text-pink-soft" />
            {`Sent at ${clockOf(sentAt ?? 0)}`}
          </>
        ) : (
          <span className="working-when-still">{`Sending it from ${bot.name}’s browser`}</span>
        )}
      </Quiet>
    </Line>
  );
}

function Editing({ message: { fault }, tools, bot }: MessageActionsProps) {
  const isLocked = tools.isBusy('tone');
  const isEmpty = !tools.text.trim();
  return (
    <>
      {fault && <Fault>{fault.text}</Fault>}
      <Line>
        {fault && NEEDS_COMPUTER.includes(fault.why) && (
          <CardLink onClick={tools.openComputer} className="me-auto">
            Open its computer
          </CardLink>
        )}
        {TONES.map(([tone, label]) => (
          <CardLink
            key={tone}
            aria-pressed={tone === tools.tone}
            disabled={isLocked || isEmpty}
            onClick={() => tools.changeTone(tone === tools.tone ? null : tone)}
            className={cn('disabled:opacity-45', tone === tools.tone && 'text-pink-soft')}
          >
            {label}
          </CardLink>
        ))}
        {bot.mayPost ? (
          <CardButton
            look="primary"
            onClick={tools.send}
            disabled={isLocked || isEmpty || tools.isBusy('send')}
          >
            Send
          </CardButton>
        ) : (
          <CardButton look="primary" onClick={tools.turnOn} disabled={tools.isBusy('on')}>
            Turn on sending
          </CardButton>
        )}
      </Line>
      {!bot.mayPost && (
        <SmallNote className="max-w-draft self-end text-end">
          {`With this on, Brok can post and send what you approve on X from ${bot.name}’s browser, one press at a time. Nothing else goes out.`}
        </SmallNote>
      )}
    </>
  );
}

const Unsure = ({ message: { fault }, tools }: Omit<MessageActionsProps, 'bot'>) => (
  <>
    <Fault>{`Not sure it went out. ${fault?.text ?? ''} Have a look first, so it is not sent twice.`}</Fault>
    <Line>
      <CardLink onClick={tools.undo} disabled={tools.isBusy('undo')}>
        Open it again
      </CardLink>
      <CardButton onClick={tools.openOnX}>Check on X</CardButton>
    </Line>
  </>
);
