import { useEffect, type RefObject } from 'react';
import type { LiveMeeting, MeetingKind } from '@shared/meetings.ts';
import { SegmentedControl } from '@/components/SegmentedControl.tsx';
import { callBrok } from '@/lib/api.ts';
import { doneSchema } from '@/lib/saving.ts';
import { COLUMN } from '../columns.tsx';
import { useTools } from '../tools.ts';
import { useJob } from '../useJob.ts';

const FOCUS_AFTER_MS = 60;
const KINDS: { value: MeetingKind; label: string; hint: string }[] = [
  {
    value: 'meeting',
    label: 'Meeting',
    hint: 'A few words are enough. Brok fills in the rest when you stop.',
  },
  {
    value: 'one',
    label: 'One to one',
    hint: 'How are they doing? What is in the way? A few words are enough.',
  },
  {
    value: 'interview',
    label: 'Interview',
    hint: 'What stood out? Brok adds their answers when you stop.',
  },
];

interface OwnNotesProps {
  live: LiveMeeting;
  pad: RefObject<HTMLTextAreaElement | null>;
  text: string;
  onType: (text: string) => void;
  justStarted?: boolean;
}

export function OwnNotes({ live, pad, text, onType, justStarted }: OwnNotesProps) {
  const { keeper } = useTools();
  const { run } = useJob();
  useEffect(() => {
    if (!justStarted) return;
    const timer = setTimeout(() => pad.current?.focus(), FOCUS_AFTER_MS);
    return () => clearTimeout(timer);
  }, [justStarted, pad]);

  function choose(kind: MeetingKind) {
    keeper.change({ kind });
    void run(() => callBrok('meet-set', { kind }, doneSchema));
  }
  return (
    <section aria-label="Your notes" className={`${COLUMN} px-28 py-24`}>
      <div className="flex min-h-34 items-center justify-between gap-12">
        <h3 className="m-0 text-detail font-semibold">Your notes</h3>
        <SegmentedControl label="Kind of notes" options={KINDS} value={live.kind} onChange={choose} />
      </div>
      <textarea
        ref={pad}
        value={text}
        onChange={event => onType(event.target.value)}
        placeholder={KINDS.find(({ value }) => value === live.kind)?.hint}
        aria-label="Your notes"
        className="mt-10 block h-[calc(100%-48px)] min-h-200 w-full resize-none border-0 bg-transparent p-0 text-own-notes text-text outline-none! placeholder:text-dim max-paired:h-200"
      />
    </section>
  );
}
