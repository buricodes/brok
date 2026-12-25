import type { Meeting } from '@shared/meetings.ts';
import { callBrok } from '@/lib/api.ts';
import { doneSchema } from '@/lib/saving.ts';
import { useMeetingChanges } from '../meetingData.ts';
import { useEditedName } from '../useEditedName.ts';
import { useJob } from '../useJob.ts';

export function MeetingName({ meeting }: { meeting: Meeting }) {
  const { id, title, state } = meeting;
  const { change } = useMeetingChanges(id);
  const { run } = useJob();
  const isUnnamed = title === 'Meeting' && state === 'writing';
  const { field } = useEditedName(
    isUnnamed ? '' : title,
    name =>
      run(async () => {
        await callBrok('meet-title', { id, title: name }, doneSchema);
        change({ title: name.trim() || title });
      }),
    true,
  );
  return (
    <input
      {...field}
      placeholder="Meeting"
      aria-label="Name of this meeting"
      className="block w-full border-0 bg-transparent p-0 text-meeting-name font-semibold tracking-meeting text-balance text-ellipsis text-text outline-none! placeholder:text-disabled focus-visible:shadow-name-focus"
    />
  );
}
