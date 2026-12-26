import type { KeyboardEvent } from 'react';
import { meetingSchema, type Meeting, type SpokenLine } from '@shared/meetings.ts';
import { Input } from '@/components/Input.tsx';
import { callBrok } from '@/lib/api.ts';
import { useMeetingChanges } from '../meetingData.ts';
import { useEditedName } from '../useEditedName.ts';
import { useJob } from '../useJob.ts';

interface SpeakerNameProps {
  meeting: Meeting;
  line: SpokenLine;
  isNaming: boolean;
  onName: (isNaming: boolean) => void;
}

export function SpeakerName({ meeting, line, isNaming, onName }: SpeakerNameProps) {
  if (isNaming) return <NameField meeting={meeting} line={line} onLeave={() => onName(false)} />;
  return (
    <button
      type="button"
      title="Name this person"
      onClick={() => onName(true)}
      className="-my-2 min-h-24 min-w-0 text-start font-semibold underline-offset-3 hover:text-brightest hover:underline"
    >
      {line.who}
    </button>
  );
}

interface NameFieldProps {
  meeting: Meeting;
  line: SpokenLine;
  onLeave: () => void;
}

function NameField({ meeting, line, onLeave }: NameFieldProps) {
  const { replace } = useMeetingChanges(meeting.id);
  const { run } = useJob();
  const { field } = useEditedName(meeting.people[line.key] ?? '', name => {
    onLeave();
    const person = { id: meeting.id, key: line.key, name };
    return run(async () => replace(await callBrok('meet-person', person, meetingSchema)));
  });
  function press(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== 'Escape') return field.onKeyDown(event);
    event.stopPropagation();
    onLeave();
  }
  return (
    <Input
      {...field}
      autoFocus
      onKeyDown={press}
      placeholder="Name"
      aria-label="Who is this?"
      className="h-26! w-150 rounded-segment! text-note! leading-20!"
    />
  );
}
