import type { FileKind, FileMode, GoogleFile } from '@shared/googleFiles.ts';

const DAY_MS = 86_400_000;
const DAYS_IN_WEEK = 7;
const KINDS: Record<FileKind, string> = { sheet: 'Sheet', doc: 'Document', slides: 'Slides' };

export const MODES: { value: FileMode; label: string }[] = [
  { value: 'ask', label: 'Asks first' },
  { value: 'free', label: 'Changes it freely' },
  { value: 'read', label: 'Only reads' },
];

const startOfDay = (time: number) => new Date(time).setHours(0, 0, 0, 0);

export function dayInWords(time: number, now = Date.now()) {
  if (!time) return '';
  const day = new Date(time);
  const daysAgo = Math.round((startOfDay(now) - startOfDay(time)) / DAY_MS);
  if (daysAgo <= 0)
    return `today at ${day.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
  if (daysAgo === 1) return 'yesterday';
  if (daysAgo < DAYS_IN_WEEK) return `on ${day.toLocaleDateString('en-GB', { weekday: 'long' })}`;
  return `on ${day.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}`;
}

function lastChange({ changedAt, changedBy, made, editedAt }: GoogleFile) {
  if (changedAt) return `${changedBy} changed it ${dayInWords(changedAt)}`;
  return made ? `${made} made it ${dayInWords(editedAt)}` : `changed ${dayInWords(editedAt)}`;
}

export function aboutFile(file: GoogleFile, showsAccount: boolean) {
  if (file.gone) return 'Brok cannot open this any more. Pick it again.';
  const about = `${KINDS[file.kind]}, ${lastChange(file)}`;
  return showsAccount ? `${about}, ${file.account}` : about;
}
