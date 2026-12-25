import { useState } from 'react';
import type { Waiting } from '@shared/inbox.ts';
import { cn } from '@/lib/cn.ts';
import { sendToBot } from '@/lib/messageToBot.ts';
import { canBeJudged, jobFor, nameOf, type Entry } from './entries.ts';
import type { ItemDetailProps } from './ItemDetail.tsx';

const LOOKS = {
  plain: 'bg-fill hover:bg-fill-hover',
  main: 'bg-text text-page',
  chosen: 'bg-pressed hover:bg-fill-hover',
  refuse: 'bg-fill text-red hover:bg-fill-hover',
};
const ALLOW = 1;
const DENY = 2;
const ALWAYS = 3;

interface ActionProps {
  look?: keyof typeof LOOKS;
  isDisabled?: boolean;
  onClick: () => void;
  children: string;
}

function Action({ look = 'plain', isDisabled, onClick, children }: ActionProps) {
  return (
    <button
      type="button"
      disabled={isDisabled}
      onClick={onClick}
      className={cn(
        'h-34 rounded-pill px-14 py-0 text-detail font-medium transition-[background-color] duration-150 ease-calm active:scale-97',
        LOOKS[look],
      )}
    >
      {children}
    </button>
  );
}

export function DetailActions({ entry, view, onOpenChat }: ItemDetailProps) {
  const { need, botId, botName } = entry;
  const openChat = () => onOpenChat(botId);
  return (
    <div className="mt-22 flex flex-wrap gap-8">
      {need ? (
        <Answers need={need} view={view} name={botName} onOpenChat={openChat} />
      ) : (
        <>
          <JobAction entry={entry} view={view} />
          {canBeJudged(entry) && <Verdicts entry={entry} view={view} />}
          <Action onClick={openChat}>{`Open ${botName}'s chat`}</Action>
        </>
      )}
    </div>
  );
}

interface AnswersProps extends Pick<ItemDetailProps, 'view'> {
  need: Waiting;
  name: string;
  onOpenChat: () => void;
}

function Answers({ need, name, view: { changes, close }, onOpenChat }: AnswersProps) {
  const [isAnswering, setIsAnswering] = useState(false);

  async function resolve(resolution: number) {
    setIsAnswering(true);
    await changes.answerApproval(need.requestId, resolution);
    close();
  }
  async function keep(isWanted: boolean) {
    await changes.answerMemory(need.id, isWanted);
    close();
  }

  if (need.kind === 'approval')
    return (
      <>
        <Action look="main" isDisabled={isAnswering} onClick={() => void resolve(ALLOW)}>
          Allow
        </Action>
        <Action isDisabled={isAnswering} onClick={() => void resolve(ALWAYS)}>
          Always allow
        </Action>
        <Action look="refuse" isDisabled={isAnswering} onClick={() => void resolve(DENY)}>
          Deny
        </Action>
      </>
    );
  if (need.kind === 'memory')
    return (
      <>
        <Action look="main" onClick={() => void keep(true)}>
          Keep
        </Action>
        <Action onClick={() => void keep(false)}>Discard</Action>
      </>
    );
  return <Action look="main" onClick={onOpenChat}>{`Answer in ${name}'s chat`}</Action>;
}

type EntryProps = Pick<ItemDetailProps, 'entry' | 'view'>;

function JobAction({ entry, view }: EntryProps) {
  const [sent, setSent] = useState<{ entry: Entry; state: 'sending' | 'sent' | 'failed' }>();
  const job = jobFor(entry);
  if (!job) return null;
  const state = sent?.entry === entry ? sent.state : undefined;

  async function hand(request: string) {
    setSent({ entry, state: 'sending' });
    const about = `About your inbox update "${nameOf(entry)}"`;
    const isSent = await sendToBot(entry.botId, `${about}:\n\n${entry.message}\n\nPlease ${request}`);
    setSent({ entry, state: isSent ? 'sent' : 'failed' });
    if (isSent && entry.section !== 'errors') view.changes.markWanted(entry.id);
  }
  const words = { sending: job.label, sent: `Sent to ${entry.botName}`, failed: 'Did not send, try again' };
  return (
    <Action
      look="main"
      isDisabled={state === 'sending' || state === 'sent'}
      onClick={() => void hand(job.request)}
    >
      {state ? words[state] : job.label}
    </Action>
  );
}

function Verdicts({ entry, view }: EntryProps) {
  const { id, verdict } = entry;
  const lookOf = (name: string) => (verdict === name ? 'chosen' : 'plain');
  const tickFor = (name: string) => (verdict === name ? '✓ ' : '');
  return (
    <>
      <Action look={lookOf('more')} onClick={() => void view.changes.judge(id, 'more')}>
        {`${tickFor('more')}More like this`}
      </Action>
      <Action look={lookOf('less')} onClick={() => void view.setAside(entry)}>
        {`${tickFor('less')}Not interested`}
      </Action>
    </>
  );
}
