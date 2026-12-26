import { useState } from 'react';
import { cn } from '@/lib/cn.ts';
import { iconAddress, lookAddress } from '@/lib/chatFiles.ts';
import { FileIcon } from './FileIcon.tsx';

const TABLE = /\.(csv|tsv)$/i;
const HAS_PAGES = /\.(pdf|docx?|pages|rtf|md|txt|html|pptx?|key|xlsx?|numbers|mp4|mov|webm)$/i;
const SIZES = { line: 'h-32 w-28', grid: 'h-28 w-24' };

interface FileThumbProps {
  place: string;
  name: string;
  isFolder?: boolean;
  size?: keyof typeof SIZES;
}

export const FileThumb = ({ place, name, isFolder, size = 'line' }: FileThumbProps) => (
  <span aria-hidden="true" className={cn('grid flex-none place-items-center text-text-soft', SIZES[size])}>
    {TABLE.test(name) && !isFolder ? (
      <span className="sheet-lines h-24 w-full rounded-hair shadow-sheet" />
    ) : (
      <Picture key={place} place={place} name={name} isFolder={isFolder} />
    )}
  </span>
);

function Picture({ place, name, isFolder }: Omit<FileThumbProps, 'size'>) {
  const [broken, setBroken] = useState(0);
  if (isFolder) return <FileIcon name="folder" className="size-24 fill-current/30" />;
  const looks = HAS_PAGES.test(name) ? [lookAddress(place), iconAddress(place)] : [iconAddress(place)];
  const address = looks[broken];
  if (!address) return <FileIcon name="file" className="size-22" />;
  const isPage = broken === 0 && looks.length > 1;
  return (
    <img
      src={address}
      alt=""
      draggable={false}
      onError={() => setBroken(broken + 1)}
      className={cn(
        'block max-h-full max-w-full',
        isPage && 'aspect-thumb h-full rounded-hair bg-sheet object-cover object-top-left shadow-sheet',
      )}
    />
  );
}
