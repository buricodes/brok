import { FileIcon } from '@/components/files/FileIcon.tsx';
import { Icon } from '@/components/Icon.tsx';
import { cn } from '@/lib/cn.ts';
import { counted } from '@/lib/counted.ts';
import { sizeInWords } from '@/lib/files.ts';
import type { ArchiveRow } from './archiveRows.ts';
import type { ChosenState } from './viewerState.ts';

const STEP = 32;
const MOST_STEPS = 5;
const ARIA_CHECKED = { none: false, some: 'mixed', all: true } as const;

interface ArchiveLineProps {
  row: ArchiveRow;
  chosen: ChosenState;
  onPick: () => void;
}

export const ArchiveLine = ({ row, chosen, onPick }: ArchiveLineProps) => (
  <li>
    <button
      type="button"
      role="checkbox"
      aria-checked={ARIA_CHECKED[chosen]}
      onClick={onPick}
      style={{ paddingInlineStart: 8 + Math.min(row.depth, MOST_STEPS) * STEP }}
      className="flex min-h-38 w-full items-center gap-12 rounded-row px-8 py-4 text-start text-control hover:bg-rule-faint focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue"
    >
      <Tick chosen={chosen} />
      <FileIcon
        name={row.isFolder ? 'folder' : 'file'}
        className={cn('size-18 flex-none text-text-soft', row.isFolder && 'fill-current/30')}
      />
      <span className="min-w-0 flex-1 wrap-anywhere">{row.name}</span>
      <small className="flex-none text-small text-text-soft tabular-nums">
        {row.isFolder ? counted(row.ids.length, 'file') : sizeInWords(row.size)}
      </small>
    </button>
  </li>
);

const Tick = ({ chosen }: { chosen: ChosenState }) => (
  <span
    className={cn(
      'tick-box-motion grid size-20 flex-none place-items-center rounded-small',
      chosen === 'none' ? 'shadow-tick-box' : 'bg-text text-page',
    )}
  >
    {chosen === 'all' && <Icon name="tick" weight={2.4} className="size-14 *:animate-tick" />}
    {chosen === 'some' && <i className="h-2 w-10 rounded-line bg-current" />}
  </span>
);
