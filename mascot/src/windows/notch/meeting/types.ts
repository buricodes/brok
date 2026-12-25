import type { NotchMeeting, NotchWrittenNotes } from '@shared/notch.ts';

export interface MeetingState {
  now: NotchMeeting | null;
  seenAt: number;
  askedFor: string;
  askUntil: number;
  written: NotchWrittenNotes | null;
  writtenUntil: number;
  recap: string;
  isRecapping: boolean;
  isMarked: boolean;
  given: string;
}

export const NO_MEETING: MeetingState = {
  now: null,
  seenAt: 0,
  askedFor: '',
  askUntil: 0,
  written: null,
  writtenUntil: 0,
  recap: '',
  isRecapping: false,
  isMarked: false,
  given: '',
};
