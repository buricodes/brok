import type { Meeting } from '@shared/meetings.ts';
import { Button } from '@/components/Button.tsx';
import { callBrok } from '@/lib/api.ts';
import { doneSchema } from '@/lib/saving.ts';
import { useSecondPress } from '@/lib/useSecondPress.ts';
import { useMeetingChanges } from '../meetingData.ts';
import { recording } from '../recording.ts';
import { useTools } from '../tools.ts';
import { useJob } from '../useJob.ts';

interface DeleteButtonsProps {
  meeting: Meeting;
  onDeleted: () => void;
}

export function DeleteButtons({ meeting, onDeleted }: DeleteButtonsProps) {
  const { onNotice } = useTools();
  const { change } = useMeetingChanges(meeting.id);
  const { run } = useJob();
  const { pressed, press } = useSecondPress();
  const { id } = meeting;

  const deleteRecording = () =>
    run(async () => {
      recording.quiet();
      await callBrok('meet-drop-audio', { id }, doneSchema);
      change({ audio: false });
    });
  const deleteMeeting = () =>
    run(async () => {
      await callBrok('meet-delete', { id }, doneSchema);
      onNotice('Meeting deleted');
      onDeleted();
    });
  return (
    <div className="-ms-13 mt-36 flex flex-wrap gap-6">
      {meeting.audio && (
        <Button
          look={pressed === 'recording' ? 'danger' : 'quiet'}
          onClick={() => press('recording', deleteRecording)}
        >
          {pressed === 'recording' ? 'Delete the recording' : 'Delete recording'}
        </Button>
      )}
      <Button
        look={pressed === 'meeting' ? 'danger' : 'quiet'}
        onClick={() => press('meeting', deleteMeeting)}
      >
        {pressed === 'meeting' ? 'Delete notes, words and recording' : 'Delete meeting'}
      </Button>
    </div>
  );
}
