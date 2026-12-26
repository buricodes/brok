import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { ArchiveEntry } from '@shared/chatFiles.ts';
import { TextButton } from '@/components/TextButton.tsx';
import { archiveQuery, countInWords, saveEntries } from '@/lib/chatFiles.ts';
import { counted } from '@/lib/counted.ts';
import { sizeInWords } from '@/lib/files.ts';
import { wordsOf } from '@/lib/saving.ts';
import { useSaving } from '@/lib/useSaving.ts';
import { ArchiveLine } from './ArchiveLine.tsx';
import { archiveRows } from './archiveRows.ts';
import { useChosen, useShownPart } from './viewerState.ts';
import { OpenElsewhere, ViewerFrame, ViewerNote, type ViewerProps } from './ViewerFrame.tsx';

const NO_ENTRIES: ArchiveEntry[] = [];

export function ArchiveViewer({ place, facts, ...actions }: ViewerProps) {
  const saving = useSaving();
  const { data: archive, error } = useQuery(archiveQuery(place));
  const { ids, stateOf, toggle } = useChosen();
  const entries = archive?.entries ?? NO_ENTRIES;
  const rows = useMemo(() => archiveRows(entries), [entries]);
  const { shown, left, showMore } = useShownPart(rows);
  const details = [countInWords(facts), sizeInWords(facts.size)].filter(Boolean).join(', ');
  const isCut = archive && archive.total > entries.length;
  function pick(own: number[]) {
    toggle(own);
    saving.startAgain();
  }
  return (
    <ViewerFrame
      facts={facts}
      about={`${details}. Nothing is unpacked yet.`}
      saving={saving}
      saveWords={ids.length ? `Save ${counted(ids.length, 'file')}` : 'Save all'}
      onSave={() => saving.save(() => saveEntries(place, ids.length ? ids : undefined))}
      {...actions}
    >
      {error && (
        <ViewerNote>
          {`${wordsOf(error)} `}
          <OpenElsewhere path={facts.path}>Open it</OpenElsewhere>
        </ViewerNote>
      )}
      {archive?.isLocked && (
        <ViewerNote>
          This zip has a password. <OpenElsewhere path={facts.path}>Open it on your Mac</OpenElsewhere>
        </ViewerNote>
      )}
      {isCut && (
        <ViewerNote>
          {`These are the first ${counted(entries.length, 'file')}. Save all takes every one of them, listed or not.`}
        </ViewerNote>
      )}
      {archive && !rows.length && <ViewerNote>This zip is empty.</ViewerNote>}
      <ul className="-mx-4 my-0 list-none p-0">
        {shown.map(row => (
          <ArchiveLine key={row.key} row={row} chosen={stateOf(row.ids)} onPick={() => pick(row.ids)} />
        ))}
      </ul>
      {left > 0 && <TextButton onClick={showMore}>{`Show more, ${left} left`}</TextButton>}
    </ViewerFrame>
  );
}
