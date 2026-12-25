import type { KeyboardEvent } from 'react';
import { SoftButton } from '@/components/SoftButton.tsx';
import { fieldOf, MOST_NOTES, type FilmNote, type FilmView } from './FilmView.ts';
import { clockText } from './filmTimes.ts';
import { FilmButtons, FilmHint, LinkButton } from './pieces.tsx';

interface FilmNotesProps {
  view: FilmView;
  notes: FilmNote[];
  isSending: boolean;
  botName: string;
  onJump: (seconds: number) => void;
  onSend: () => void;
}

function hintFor(amount: number) {
  if (!amount) return 'Stop the film anywhere and click the spot you mean.';
  return amount < MOST_NOTES ? 'Play on, or click another spot.' : 'That is the most for one go.';
}

export function FilmNotes({ view, notes, isSending, botName, onJump, onSend }: FilmNotesProps) {
  return (
    <div className="mt-12">
      <FilmHint role="status">{hintFor(notes.length)}</FilmHint>
      {notes.map((note, place) => (
        <NoteLine
          key={note.id}
          note={note}
          number={place + 1}
          onWrite={text => view.write(note.id, text)}
          onDrop={() => view.drop(note.id)}
          onJump={() => onJump(note.at)}
          onSend={onSend}
        />
      ))}
      <FilmButtons>
        <SoftButton look="primary" disabled={isSending} onClick={onSend}>
          {isSending ? 'Sending…' : `Send to ${botName}`}
        </SoftButton>
        <LinkButton onClick={() => view.change({ mode: 'watch', notes: [] })}>Cancel</LinkButton>
      </FilmButtons>
    </div>
  );
}

interface NoteLineProps {
  note: FilmNote;
  number: number;
  onWrite: (text: string) => void;
  onDrop: () => void;
  onJump: () => void;
  onSend: () => void;
}

function NoteLine({ note, number, onWrite, onDrop, onJump, onSend }: NoteLineProps) {
  function sendOnEnter(event: KeyboardEvent) {
    if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
    event.preventDefault();
    onSend();
  }
  return (
    <div className="grid min-h-50 grid-cols-film-note items-center gap-10 border-0 border-b border-solid border-line focus-within:border-pink-soft motion-safe:animate-lift-row">
      <span className="size-24 rounded-half bg-pink text-center font-system text-note leading-24 font-bold">
        {number}
      </span>
      <button
        type="button"
        aria-label={`Go to ${clockText(note.at)}`}
        onClick={onJump}
        className="min-h-36 text-start text-text-soft tabular-nums"
      >
        {clockText(note.at)}
      </button>
      <input
        id={fieldOf(note)}
        maxLength={400}
        aria-label={`What should change at spot ${number}`}
        placeholder="What should change here?"
        value={note.text}
        onChange={event => onWrite(event.target.value)}
        onKeyDown={sendOnEnter}
        className="h-44 w-full min-w-0 border-0 bg-transparent p-0 text-text outline-none placeholder:text-text-quiet"
      />
      <LinkButton onClick={onDrop}>Remove</LinkButton>
    </div>
  );
}
