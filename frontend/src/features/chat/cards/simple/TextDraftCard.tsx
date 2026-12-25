import { useState } from 'react';
import { SoftButton } from '@/components/SoftButton.tsx';
import { cn } from '@/lib/cn.ts';
import type { TextDraft } from '@shared/simpleCards.ts';
import type { CardProps } from '../Card.tsx';
import {
  CARD_FIELD,
  CARD_FIELD_FOCUS,
  CardBox,
  CardButtons,
  CardNote,
  CardText,
  CardTitle,
} from './CardBox.tsx';
import { draftProblem } from './draftProblem.ts';
import { useCardRequest } from './useCardRequest.ts';

const STATES: Record<string, string> = { sent: 'Sent', sending: 'Sending…', discarded: 'Discarded' };

export function TextDraftCard({ row, around }: CardProps) {
  const draft = row.b.message?.draft;
  const { recipientName, to, body = '' }: TextDraft = draft && !('cond' in draft) ? draft : {};
  const { draftSendState: state = 'editable', draftSendError: problem } = row.b;
  return (
    <CardBox>
      <CardTitle>{`Message to ${recipientName || to || 'someone'}`}</CardTitle>
      {state === 'editable' ? (
        <Editor
          body={body}
          problem={problem && draftProblem(problem, around.bot.name)}
          about={{ agentId: around.bot.id, entryId: row.id }}
        />
      ) : (
        <>
          <CardText>{body}</CardText>
          <CardNote>{Object.hasOwn(STATES, state) ? STATES[state] : state}</CardNote>
        </>
      )}
    </CardBox>
  );
}

interface EditorProps {
  body: string;
  problem?: string;
  about: { agentId: string; entryId: string };
}

function Editor({ body, problem, about }: EditorProps) {
  const [words, setWords] = useState(body);
  const request = useCardRequest();
  return (
    <>
      <textarea
        aria-label="Message"
        rows={3}
        value={words}
        onChange={event => setWords(event.target.value)}
        className={cn(CARD_FIELD, CARD_FIELD_FOCUS)}
      />
      <CardButtons className="mt-10">
        <SoftButton
          look="primary"
          onClick={() => request('draft-send', { ...about, imessage: { body: words } })}
        >
          Send
        </SoftButton>
        <SoftButton onClick={() => request('draft-discard', about)}>Discard</SoftButton>
      </CardButtons>
      {problem && <div className="text-small leading-22 text-red">{problem}</div>}
    </>
  );
}
