import { useState } from 'react';
import { cn } from '@/lib/cn.ts';
import { useFocusAfterSwap } from '@/lib/useFocusAfterSwap.ts';
import type { ChatFile } from './chatFile.ts';
import { FileLine } from './FileLine.tsx';
import { FilePile } from './FilePile.tsx';

const MOST_LINES = 5;

interface FileListProps {
  files: ChatFile[];
  isOwn?: boolean;
  onSave?: (places: string[]) => void;
}

export function FileList({ files, isOwn = false, onSave }: FileListProps) {
  const [isOpen, setOpen] = useState(false);
  const { ref, onClick } = useFocusAfterSwap(isOpen);
  if (files.length > MOST_LINES)
    return (
      <div ref={ref} onClick={onClick} className="flex w-full flex-col">
        <FilePile files={files} isOwn={isOwn} isOpen={isOpen} onToggle={() => setOpen(!isOpen)} />
      </div>
    );
  return (
    <ul className={cn('m-0 max-w-full list-none p-0', isOwn ? '-me-8 w-fit' : '-ms-8 w-file-list')}>
      {files.map(file => (
        <FileLine key={file.id} file={file} isOwn={isOwn} onSave={onSave && (() => onSave([file.place]))} />
      ))}
    </ul>
  );
}
