import type { NotchState } from '../state/types.ts';

const WRITING = 180;
const LIVE = 160;

export const closedMeetingLook = ({ meeting }: NotchState) =>
  meeting.now?.mode === 'writing' ? WRITING : LIVE;
