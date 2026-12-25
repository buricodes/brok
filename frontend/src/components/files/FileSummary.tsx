import { FileBadge } from '@/components/FileBadge.tsx';
import { aboutFile, endingOf, type ShownFile } from '@/lib/files.ts';
import { FileIcon } from './FileIcon.tsx';

const LONGEST_WHOLE = 18;
const KEPT_ENDING = 9;

export function FileSummary({ file, isAdding }: { file: ShownFile; isAdding?: boolean }) {
  const ending = endingOf(file.name);
  return (
    <>
      <FileBadge
        ending={ending}
        isFolder={file.folder}
        className={isAdding ? 'adding-motion opacity-30' : 'adding-motion'}
      >
        <Mark ending={ending} isFolder={file.folder} />
      </FileBadge>
      <span className="min-w-0 flex-1">
        <FileName name={file.name || 'File'} />
        <SmallLine>{aboutFile(file)}</SmallLine>
      </span>
    </>
  );
}

function Mark({ ending, isFolder }: { ending: string; isFolder?: boolean }) {
  if (isFolder) return <FileIcon name="folder" className="size-22 fill-current/30" />;
  return ending || <FileIcon name="file" className="size-20" />;
}

export const SmallLine = ({ children }: { children: string }) => (
  <small className="block truncate text-label text-text-quiet tabular-nums">{children}</small>
);

function FileName({ name }: { name: string }) {
  const cut = name.length > LONGEST_WHOLE ? name.length - KEPT_ENDING : name.length;
  return (
    <b title={name} className="flex text-small font-medium whitespace-pre">
      <span className="overflow-hidden text-ellipsis">{name.slice(0, cut)}</span>
      {cut < name.length && <span className="flex-none">{name.slice(cut)}</span>}
    </b>
  );
}
