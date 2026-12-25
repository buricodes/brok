import { useRef, type SyntheticEvent } from 'react';
import { meetingAnswerSchema, type MeetingAnswer } from '@shared/meetings.ts';
import { Button } from '@/components/Button.tsx';
import { Fold } from '@/components/Fold.tsx';
import { callBrok } from '@/lib/api.ts';
import { useKeptState } from '@/lib/useKeptState.ts';
import { Moment } from '../Moment.tsx';
import { SpokenWords } from '../SpokenWords.tsx';
import { useJob } from '../useJob.ts';
import { clock } from '../words.ts';

const LABEL = 'Ask across all your meetings';

interface AskMeetingsProps {
  onOpen: (id: string, at: number) => void;
}

export function AskMeetings({ onOpen }: AskMeetingsProps) {
  const field = useRef<HTMLInputElement>(null);
  const [question, setQuestion] = useKeptState('meetings-question', '');
  const [answer, setAnswer] = useKeptState<MeetingAnswer | null>('meetings-answer', null);
  const { isBusy, run } = useJob();

  function ask(event?: SyntheticEvent) {
    event?.preventDefault();
    setAnswer(null);
    if (!question.trim()) return field.current?.focus();
    void run(async () => setAnswer(await callBrok('meet-ask', { q: question }, meetingAnswerSchema)));
  }
  function clear() {
    setAnswer(null);
    setQuestion('');
  }

  return (
    <div className="mt-34">
      <form
        onSubmit={ask}
        className="focus-motion flex h-48 items-center gap-10 rounded-menu bg-popover pr-8 pl-16 shadow-ask focus-within:shadow-field-focus"
      >
        <input
          ref={field}
          value={question}
          onChange={event => setQuestion(event.target.value)}
          placeholder={LABEL}
          aria-label={LABEL}
          autoComplete="off"
          className="min-w-0 flex-1 border-0 bg-transparent text-spoken leading-20 text-text outline-none! placeholder:text-dim"
        />
        <Button disabled={isBusy} onClick={answer ? clear : () => ask()}>
          {askWord(isBusy, !!answer)}
        </Button>
      </form>
      <Fold isOpen={!!answer}>{answer && <Answer answer={answer} onOpen={onOpen} />}</Fold>
    </div>
  );
}

function askWord(isBusy: boolean, isAnswered: boolean) {
  if (isBusy) return 'Looking…';
  return isAnswered ? 'Clear' : 'Ask';
}

function Answer({ answer, onOpen }: AskMeetingsProps & { answer: MeetingAnswer }) {
  return (
    <div aria-live="polite" className="px-4 pt-16 pb-2">
      <p className="m-0 max-w-answer text-written text-pretty">
        <SpokenWords text={answer.answer} isOneByOne />
      </p>
      {answer.refs.length > 0 && (
        <div className="mt-12 flex flex-wrap gap-8">
          {answer.refs.map(({ id, title, when, at }, place) => (
            <Moment key={place} onClick={() => onOpen(id, at)}>
              {`${title}, ${when}, ${clock(at)}`}
            </Moment>
          ))}
        </div>
      )}
    </div>
  );
}
