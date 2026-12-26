import { useEffect, useRef, type ReactNode } from 'react';
import { Icon } from '@/components/Icon.tsx';
import { SoftButton, type SoftButtonProps } from '@/components/SoftButton.tsx';
import type { Comment, Comments } from './useComments.ts';

export interface Question {
  title: string;
  text: string;
  yes: string;
  no?: string;
  run: () => unknown;
}

interface ViewerFooterProps {
  question: Question | null;
  comments: Comments;
  botName: string;
  onAnswer: (isYes: boolean) => void;
}

export function ViewerFooter({ question, comments, botName, onAnswer }: ViewerFooterProps) {
  if (question)
    return (
      <Foot>
        <Ask question={question} onAnswer={onAnswer} />
      </Foot>
    );
  if (comments.picked) return null;
  if (comments.comments.length)
    return (
      <Foot>
        <Tray comments={comments} botName={botName} />
      </Foot>
    );
  if (!comments.isOn) return null;
  return (
    <Foot>
      <p className="m-0 text-dim">Click the part you want changed.</p>
    </Foot>
  );
}

const Foot = ({ children }: { children: ReactNode }) => (
  <div className="flex-none border-t border-rule px-18 py-12 motion-safe:animate-foot-up">{children}</div>
);

const LongButton = (props: SoftButtonProps) => (
  <SoftButton className="block! max-w-[min(340px,60%)] truncate" {...props} />
);

interface AskProps {
  question: Question;
  onAnswer: (isYes: boolean) => void;
}

function Ask({ question, onAnswer }: AskProps) {
  const no = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (document.activeElement?.tagName !== 'IFRAME') no.current?.focus({ preventScroll: true });
  }, [question]);
  return (
    <div role="alertdialog" aria-label={question.title} className="flex items-center gap-8">
      <div className="min-w-0 flex-1">
        <b className="font-semibold wrap-anywhere">{question.title}</b>
        {question.text && (
          <p className="m-0 mt-2 max-h-80 overflow-auto wrap-anywhere whitespace-pre-wrap text-dim">
            {question.text}
          </p>
        )}
      </div>
      <LongButton look="primary" onClick={() => onAnswer(true)}>
        {question.yes}
      </LongButton>
      <LongButton ref={no} onClick={() => onAnswer(false)}>
        {question.no ?? 'Not now'}
      </LongButton>
    </div>
  );
}

function Tray({ comments, botName }: { comments: Comments; botName: string }) {
  const { comments: list, isSending, isOn, remove, send } = comments;
  const what = list.length === 1 ? 'comment' : `${list.length} comments`;
  return (
    <>
      <ol className="m-0 mb-10 max-h-168 list-none overflow-auto overscroll-contain p-0">
        {list.map((comment, place) => (
          <Line key={comment.key} comment={comment} number={place + 1} onRemove={() => remove(comment.key)} />
        ))}
      </ol>
      <div className="flex items-center gap-12">
        <LongButton look="primary" disabled={isSending} onClick={() => void send()}>
          {isSending ? 'Sending' : `Send ${what} to ${botName}`}
        </LongButton>
        <small className="text-action leading-20 text-dim">{isOn && 'Click another part to add more.'}</small>
      </div>
    </>
  );
}

interface LineProps {
  comment: Comment;
  number: number;
  onRemove: () => void;
}

function Line({ comment, number, onRemove }: LineProps) {
  return (
    <li className="flex items-start gap-10 py-5 motion-safe:animate-foot-up">
      <i className="size-20 flex-none rounded-half bg-pink text-center text-tiny leading-20 font-semibold text-white not-italic">
        {number}
      </i>
      <span className="min-w-0 flex-1 wrap-anywhere">
        <em className="block truncate text-label text-dim not-italic">{comment.text || 'This part'}</em>
        {comment.words}
      </span>
      <button
        type="button"
        aria-label={`Remove comment ${number}`}
        onClick={onRemove}
        className="grid size-28 flex-none place-items-center rounded-segment text-dim hover:bg-fill hover:text-brightest"
      >
        <Icon name="cross" weight={1.8} className="size-13" />
      </button>
    </li>
  );
}
