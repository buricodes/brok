import type { MeetingLine, OpenPromise } from '@shared/meetings.ts';
import { foldAway } from '../actions/foldAway.ts';
import { meetings } from '../state/meetings.ts';
import { note } from '../state/note.ts';
import { deletes, send, type Menu } from './entries.tsx';

const openMeeting = (id: string) => meetings.events.tell({ kind: 'open', id });

async function removeMeeting({ id }: MeetingLine, row: HTMLElement) {
  await send('meet-delete', { id });
  await foldAway(row);
  note('Meeting deleted');
  await meetings.loadHome();
}

async function removePromise({ meet, id }: OpenPromise, row: HTMLElement) {
  await send('meet-done', { id: meet, todo: id, done: true });
  await foldAway(row);
  await meetings.loadHome();
}

const promiseMenu = (promise: OpenPromise, row: HTMLElement): Menu => ({
  title: promise.task,
  items: [
    { label: 'Open the meeting', icon: 'open', run: () => openMeeting(promise.meet) },
    deletes('Take it off the list', () => removePromise(promise, row)),
  ],
});

export function meetingMenu(row: HTMLElement): Menu | null {
  const { meeting: meetingId, promise: promiseName } = row.dataset;
  const { home } = meetings;
  const promise = home?.todo.find(({ meet, id }) => `${meet}:${id}` === promiseName);
  if (promise) return promiseMenu(promise, row);
  const meeting = home?.list.find(({ id }) => id === meetingId);
  if (!meeting) return null;
  return {
    title: meeting.title,
    items: [
      { label: 'Open', icon: 'open', run: () => openMeeting(meeting.id) },
      { ...deletes('Delete meeting', () => removeMeeting(meeting, row)), off: meeting.state === 'writing' },
    ],
  };
}
