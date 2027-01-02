import { useId, useState, type FormEvent } from 'react';
import type { TodayMeeting } from '@shared/meetings.ts';
import { Input } from '@/components/Input.tsx';
import { clockOf } from '@/lib/times.ts';

const LONGEST = 400;

interface WhatToSayProps {
  meeting: TodayMeeting;
  onSave: (say: string) => Promise<unknown>;
}

export function WhatToSay({ meeting: { start, say }, onSave }: WhatToSayProps) {
  const id = useId();
  const [words, setWords] = useState(say);
  const isSaved = words.trim() === say;
  const save = () => (isSaved ? undefined : void onSave(words.trim()));
  function submit(event: FormEvent) {
    event.preventDefault();
    save();
  }
  return (
    <form onSubmit={submit} className="ms-62 mt-12 max-w-520 animate-lift-quick max-paired:ms-0">
      <label htmlFor={id}>What should I say for you at {clockOf(start)}?</label>
      <Input
        id={id}
        value={words}
        maxLength={LONGEST}
        placeholder="We are on time, the photos come on Monday"
        onChange={({ target }) => setWords(target.value)}
        onBlur={save}
        className="mt-8 w-full"
      />
      <p className="m-0 mt-6 text-detail text-dim">
        {say && isSaved
          ? 'Noted. I say only this, and never promise anything for you.'
          : 'I say only this, note the rest, and never promise anything for you.'}
      </p>
    </form>
  );
}
