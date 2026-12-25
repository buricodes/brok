import { useState } from 'react';
import { draftedFollowUpSchema, type FollowUp, type Meeting } from '@shared/meetings.ts';
import { callBrok } from '@/lib/api.ts';
import { useMeetingChanges } from '../meetingData.ts';
import { useJob } from '../useJob.ts';

export function useFollowUp(meeting: Meeting) {
  const { change } = useMeetingChanges(meeting.id);
  const { run } = useJob();
  const [draft, setDraft] = useState<FollowUp | 'writing' | null>(null);

  function keepAndClose() {
    if (draft && draft !== 'writing') change({ mail: draft });
    setDraft(null);
  }
  function press() {
    if (draft) return meeting.mail ? keepAndClose() : setDraft(null);
    if (meeting.mail) return setDraft(meeting.mail);
    setDraft('writing');
    void run(async () => {
      try {
        setDraft((await callBrok('meet-draft', { id: meeting.id }, draftedFollowUpSchema)).mail);
      } catch (problem) {
        setDraft(null);
        throw problem;
      }
    });
  }
  return { draft, setDraft, press, keepAndClose };
}
