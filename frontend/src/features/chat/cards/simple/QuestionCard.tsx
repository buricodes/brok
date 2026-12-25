import { useState } from 'react';
import type { Question } from '@shared/simpleCards.ts';
import { useChatTools } from '../../chatTools.ts';
import { SoftButton } from '@/components/SoftButton.tsx';
import { cn } from '@/lib/cn.ts';
import type { CardProps } from '../Card.tsx';
import { CardBox, CardButtons, CardNote, CardTitle } from './CardBox.tsx';
import { useCardRequest } from './useCardRequest.ts';

export function QuestionCard({ row, around }: CardProps) {
  const question = row.b.message?.widget ?? {};
  const answer = around.answers[row.id];
  return (
    <CardBox>
      <CardTitle>{question.prompt}</CardTitle>
      {answer == null ? (
        <Choices question={question} rowId={row.id} botId={around.bot.id} />
      ) : (
        <CardNote>{`You answered: ${answer}`}</CardNote>
      )}
    </CardBox>
  );
}

interface ChoicesProps {
  question: Question;
  rowId: string;
  botId: string;
}

function Choices({ question, rowId, botId }: ChoicesProps) {
  const { note } = useChatTools();
  const [picked, setPicked] = useState<string[]>([]);
  const request = useCardRequest();
  const { options = [], multiSelect } = question;
  const about = { agentId: botId, entryId: rowId };
  const answer = (value: string) => request('widget', { ...about, value });
  const pick = (label: string) =>
    setPicked(picked.includes(label) ? picked.filter(other => other !== label) : [...picked, label]);
  const sendPicked = () => (picked.length ? answer(picked.join(', ')) : note('Pick at least one'));
  return (
    <>
      {options.map(({ label, description }, place) => (
        <button
          key={place}
          type="button"
          aria-pressed={multiSelect ? picked.includes(label) : undefined}
          onClick={() => (multiSelect ? pick(label) : answer(label))}
          className={cn(
            'mt-6 block w-full rounded-row border border-solid bg-fill-faint px-12 py-8 text-start text-control leading-22 hover:bg-fill',
            picked.includes(label) ? 'border-text' : 'border-line',
          )}
        >
          {label}
          {description && <small className="block text-text-quiet">{description}</small>}
        </button>
      ))}
      <CardButtons className="mt-10">
        {multiSelect && (
          <SoftButton look="primary" onClick={sendPicked}>
            Send
          </SoftButton>
        )}
        <SoftButton onClick={() => request('widget-dismiss', about)}>Skip</SoftButton>
      </CardButtons>
      <CardNote className="mt-8">Or type your own answer below.</CardNote>
    </>
  );
}
