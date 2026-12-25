import { z } from 'zod';
import type { FollowUp } from '@shared/meetings.ts';
import { Button } from '@/components/Button.tsx';
import { Input } from '@/components/Input.tsx';
import { callBrok } from '@/lib/api.ts';
import { useTools } from '../tools.ts';
import { useJob } from '../useJob.ts';

const savedSchema = z.object({ text: z.string() });
const BOX = 'mt-18 grid gap-10 rounded-panel bg-popover px-18 py-16';
const LINE = 'grid grid-cols-[60px_minmax(0,1fr)] items-center text-note leading-20';

interface FollowUpMailProps {
  meetingId: string;
  draft: FollowUp | 'writing';
  onChange: (draft: FollowUp) => void;
  onClose: () => void;
}

export function FollowUpMail({ meetingId, draft, onChange, onClose }: FollowUpMailProps) {
  const { onNotice } = useTools();
  const { isBusy, run } = useJob();
  if (draft === 'writing')
    return (
      <div className={BOX}>
        <p className="m-0 text-pretty text-dim">Writing a draft…</p>
      </div>
    );
  const save = () =>
    run(async () => onNotice((await callBrok('meet-mail', { id: meetingId, ...draft }, savedSchema)).text));
  const copy = async () => {
    await navigator.clipboard.writeText(draft.body);
    onNotice('Copied');
  };
  return (
    <div className={BOX}>
      <label className={LINE}>
        <span className="text-dim">To</span>
        <Input
          type="email"
          multiple
          value={draft.to}
          onChange={event => onChange({ ...draft, to: event.target.value })}
          placeholder="name@example.com"
          className="bg-button!"
        />
      </label>
      <label className={LINE}>
        <span className="text-dim">Subject</span>
        <Input
          value={draft.subject}
          onChange={event => onChange({ ...draft, subject: event.target.value })}
          className="bg-button!"
        />
      </label>
      <textarea
        rows={7}
        aria-label="Message"
        value={draft.body}
        onChange={event => onChange({ ...draft, body: event.target.value })}
        className="min-h-76 w-full min-w-0 resize-y rounded-field border-0 bg-button px-11 py-9 text-option text-text shadow-field outline-none! placeholder:text-dim focus:shadow-field-focus"
      />
      <div className="mt-12 flex flex-wrap gap-8">
        <Button look="primary" disabled={isBusy} onClick={save}>
          {isBusy ? 'Saving…' : 'Save to drafts'}
        </Button>
        <Button onClick={() => run(copy)}>Copy</Button>
        <Button look="quiet" onClick={onClose}>
          Close
        </Button>
      </div>
    </div>
  );
}
