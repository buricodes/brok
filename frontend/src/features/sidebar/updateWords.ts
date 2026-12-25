import type { UpdateProgress } from '@shared/update.ts';

const MINUTE = 60;
const LONGEST_IN_MINUTES = 90;

export interface UpdateWords {
  title: string;
  note?: string;
  action?: 'update' | 'restart' | 'again' | 'news';
}

export const ACTIONS = {
  update: 'Update',
  restart: 'Restart now',
  again: 'Try again',
  news: 'What is new',
};

const TROUBLES: Record<NonNullable<UpdateProgress['trouble']>, UpdateWords> = {
  stopped: { title: 'The update stopped', note: 'Nothing was changed', action: 'again' },
  stranger: { title: 'Not a Brok file', note: 'It was not installed', action: 'again' },
  space: { title: 'Not enough space', note: 'Brok needs 1 GB free', action: 'again' },
};

export function timeLeft(seconds: number | null) {
  if (seconds === null) return 'Working out the time';
  if (seconds < MINUTE) return 'Under 1 min left';
  const minutes = Math.round(seconds / MINUTE);
  if (minutes <= LONGEST_IN_MINUTES) return `About ${minutes} min left`;
  return `About ${Math.round(minutes / MINUTE)} hours left`;
}

function waitWords(names: string[]) {
  if (names.length === 1) return `Restarts when ${names[0]} is done`;
  return names.length ? `Restarts when ${names.length} jobs are done` : 'Restarts in a moment';
}

export function wordsOfUpdate(
  version: string,
  progress: UpdateProgress | null,
  isDone: boolean,
): UpdateWords {
  if (!progress) {
    if (isDone) return { title: 'Brok is up to date', note: `You have ${version}`, action: 'news' };
    return { title: `Brok ${version}`, action: 'update' };
  }
  if (progress.trouble) return TROUBLES[progress.trouble];
  if (progress.isOffline) return { title: 'No internet', note: 'Carries on later' };
  switch (progress.phase) {
    case 'check':
      return { title: 'Checking the download', note: 'Making sure it is from Brok' };
    case 'wait':
      return { title: 'Ready', note: waitWords(progress.waitingFor), action: 'restart' };
    case 'restart':
      return { title: 'Restarting', note: 'Brok opens again by itself' };
    default:
      return { title: 'Downloading', note: timeLeft(progress.secondsLeft) };
  }
}
