import { MeetingRecorder } from './MeetingRecorder.ts';
import type { RecordedMeeting } from './MeetingRecorder.ts';

let recorder: MeetingRecorder | null = null;
let takenOver = '';

function stopRecording() {
  recorder?.stop();
  recorder = null;
}

function startRecording(meeting: RecordedMeeting, openCall: (() => Promise<MediaStream | null>) | null) {
  stopRecording();
  recorder = new MeetingRecorder(meeting, openCall, {
    onTakenOver() {
      takenOver = meeting.id;
      stopRecording();
    },
    onVoiceLost: () => startRecording(meeting, openCall),
  });
}

export function recordMeeting(
  meeting: RecordedMeeting | null | undefined,
  host: string,
  openCall: (() => Promise<MediaStream | null>) | null = null,
) {
  if (meeting?.id === takenOver && meeting.recorder === false) takenOver = '';
  if (!meeting || meeting.host !== host || meeting.id === takenOver) return stopRecording();
  if (recorder?.id === meeting.id) return recorder.change(meeting);
  startRecording(meeting, openCall);
}
