import { useState, type FormEvent } from 'react';
import type { MeetingsHome } from '@shared/meetings.ts';
import { Button } from '@/components/Button.tsx';
import { Input } from '@/components/Input.tsx';
import { callBrok } from '@/lib/api.ts';
import { doneSchema } from '@/lib/saving.ts';
import { useJob } from '../useJob.ts';
import { visitInWords } from './seatWords.ts';

const LABEL = 'Send Brok into a call now';

export function SendBrok({ home: { visit, today } }: { home: MeetingsHome }) {
  const [link, setLink] = useState('');
  const { isBusy, run } = useJob();
  const isElsewhere = visit && !today.some(({ key }) => key === visit.key);
  const send = () =>
    run(async () => {
      await callBrok('meet-go', { link }, doneSchema);
      setLink('');
    });
  function submit(event: FormEvent) {
    event.preventDefault();
    void send();
  }
  if (visit)
    return isElsewhere ? (
      <div className="mt-18 flex items-center gap-14">
        <p role="status" className="m-0 min-w-0 flex-1 text-dim">
          {visitInWords(visit.state, visit.mayAnswer)}
        </p>
        <Button onClick={() => run(() => callBrok('meet-send-out', {}, doneSchema))}>Call Brok back</Button>
      </div>
    ) : null;
  return (
    <form onSubmit={submit} className="mt-18 flex items-center gap-10">
      <Input
        value={link}
        aria-label={LABEL}
        placeholder="Paste a Meet, Zoom or Teams link and Brok sits in now"
        onChange={({ target }) => setLink(target.value)}
        className="min-w-0 flex-1"
      />
      {link.trim() && (
        <Button disabled={isBusy} onClick={send}>
          Send Brok
        </Button>
      )}
    </form>
  );
}
