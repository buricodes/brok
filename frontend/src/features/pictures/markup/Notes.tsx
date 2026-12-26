import type { ReactNode } from 'react';
import { CrossIcon } from '../CloseButton.tsx';
import type { MarkUp, MarkUpState } from './MarkUp.ts';
import type { NoteId } from './sheet.ts';

const LIST = '-mx-8 mt-14 min-h-0 flex-1 overflow-y-auto overscroll-contain px-8';
const NUMBER =
  'mt-6 size-22 flex-none rounded-half text-center font-system text-label leading-22 font-semibold text-white not-italic';

export function Notes({ work, state }: { work: MarkUp; state: MarkUpState }) {
  const { marks, all } = state.sheet;
  if (state.stage !== 'mark') return <div className={LIST} />;
  return (
    <div className={LIST}>
      {marks.map(({ id, text }, place) => (
        <Note
          key={id}
          id={id}
          value={text}
          placeholder="What should change here?"
          label={`Mark ${place + 1}: what should change here`}
          onWrite={work.write}
          number={<i className={`${NUMBER} bg-marker`}>{place + 1}</i>}
        >
          <button
            type="button"
            aria-label={`Remove mark ${place + 1}`}
            onClick={() => work.drop(id)}
            className="grid h-34 w-32 flex-none place-items-center rounded-segment text-axis hover:text-brightest"
          >
            <CrossIcon className="size-13" />
          </button>
        </Note>
      ))}
      <Note
        id="all"
        value={all}
        placeholder="For the whole picture"
        label="What should change in the whole picture"
        onWrite={work.write}
        number={
          <i aria-hidden="true" className={`${NUMBER} bg-whole-picture`}>
            +
          </i>
        }
      />
    </div>
  );
}

interface NoteProps {
  id: NoteId;
  value: string;
  placeholder: string;
  label: string;
  number: ReactNode;
  onWrite: (id: NoteId, text: string) => void;
  children?: ReactNode;
}

const Note = ({ id, value, placeholder, label, number, onWrite, children }: NoteProps) => (
  <div className="flex animate-note-in gap-12 border-0 border-b border-solid border-rule py-9 focus-within:border-pink-mid">
    {number}
    <textarea
      rows={1}
      data-note={id}
      maxLength={600}
      placeholder={placeholder}
      aria-label={label}
      value={value}
      onChange={event => onWrite(id, event.target.value)}
      className="field-sizing-content max-h-140 min-h-34 min-w-0 flex-1 resize-none border-0 bg-transparent px-0 py-7 font-[inherit] text-option text-text outline-0 placeholder:text-axis"
    />
    {children}
  </div>
);
