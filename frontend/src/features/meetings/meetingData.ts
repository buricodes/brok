import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import {
  meetingSchema,
  meetingSettingsSchema,
  meetingsHomeSchema,
  type Meeting,
  type MeetingsHome,
  type TodayMeeting,
} from '@shared/meetings.ts';
import { callBrok } from '@/lib/api.ts';

export const HOME = ['meetings'];
export const meetingKey = (id: string) => ['meeting', id];

export const homeQuery = (onHome: (home: MeetingsHome) => void) => ({
  queryKey: HOME,
  gcTime: Infinity,
  queryFn: async () => {
    const home = await callBrok('meet-home', {}, meetingsHomeSchema);
    onHome(home);
    return home;
  },
});

export const readMeeting = (id: string) => callBrok('meet-get', { id }, meetingSchema);

export const keepMeeting = (queries: QueryClient, meeting: Meeting) =>
  queries.setQueryData(meetingKey(meeting.id), meeting);

export function useMeetingChanges(id: string) {
  const queries = useQueryClient();
  return {
    replace: (meeting: Meeting) => keepMeeting(queries, meeting),
    change: (part: Partial<Meeting>) =>
      queries.setQueryData<Meeting>(meetingKey(id), meeting => meeting && { ...meeting, ...part }),
  };
}

export function useTodayChange() {
  const queries = useQueryClient();
  return (today: TodayMeeting[]) =>
    queries.setQueryData<MeetingsHome>(HOME, home => home && { ...home, today });
}

export function useSettingsChange() {
  const queries = useQueryClient();
  return async (change: { calendar?: boolean; auto?: boolean; keepAudio?: boolean }) => {
    const settings = await callBrok('meet-settings', change, meetingSettingsSchema);
    queries.setQueryData<MeetingsHome>(HOME, home => home && { ...home, settings });
  };
}
