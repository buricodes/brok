import type { GoogleFile } from '@shared/googleFiles.ts';
import type { Team } from '../access/BotAccess.tsx';
import { ListHeader } from '../access/ListHeader.tsx';
import { FileRow } from './FileRow.tsx';
import type { GoogleChanges } from './useGoogleFiles.ts';

export interface FileListProps extends Team {
  title: string;
  hint?: string;
  files: GoogleFile[];
  showsAccount: boolean;
  isNew: (id: string) => boolean;
  leaving: string;
  onLeaving: (id: string) => void;
  changes: GoogleChanges;
}

export function FileList({ title, hint, files, isNew, leaving, onLeaving, ...row }: FileListProps) {
  if (!files.length) return null;
  return (
    <section>
      <ListHeader title={title}>
        {hint && <span className="text-action leading-20 text-dim">{hint}</span>}
      </ListHeader>
      {files.map((file, place) => (
        <FileRow
          key={file.id}
          file={file}
          place={place}
          isNew={isNew(file.id)}
          isLeaving={leaving === file.id}
          onLeaving={isLeaving => onLeaving(isLeaving ? file.id : '')}
          {...row}
        />
      ))}
    </section>
  );
}
