import { useState } from 'react';
import { FileThumb } from '@/components/files/FileThumb.tsx';
import { Icon } from '@/components/Icon.tsx';
import { shortFacts } from '@/lib/chatFiles.ts';
import { aboutFile } from '@/lib/files.ts';
import type { ChatFile } from './chatFile.ts';
import { FilePeek } from './FilePeek.tsx';
import { useOpenFile } from './useOpenFile.ts';

interface FileLineProps {
  file: ChatFile;
  isOwn: boolean;
  onSave?: () => void;
}

export function FileLine({ file, isOwn, onSave }: FileLineProps) {
  const { facts, path, isGone, open } = useOpenFile(file);
  const [isPeeking, setPeeking] = useState(false);
  const { name, place, folder } = file;
  const about = facts ? shortFacts(facts) : aboutFile(file);
  return (
    <li
      onPointerEnter={() => setPeeking(true)}
      onPointerLeave={() => setPeeking(false)}
      className="group/file relative flex items-center rounded-row hover:bg-rule-faint"
    >
      <button
        type="button"
        data-path={path}
        disabled={isGone}
        onClick={open}
        className="flex min-h-42 min-w-0 flex-1 items-center gap-11 rounded-row px-8 py-4 text-start disabled:cursor-default focus-visible:outline-2 focus-visible:outline-blue"
      >
        <FileThumb place={place} name={name} isFolder={folder} />
        <span className="flex min-w-0 flex-1 items-baseline gap-10">
          <b title={name} className="truncate text-control font-medium">
            {name}
          </b>
          <small className="flex-none text-label text-text-quiet tabular-nums">
            {isGone ? 'Not there any more' : about}
          </small>
        </span>
      </button>
      {onSave && !isGone && (
        <button
          type="button"
          aria-label={`Save ${name}`}
          title="Save in Downloads"
          onClick={onSave}
          className="fade-motion me-6 grid size-30 flex-none place-items-center rounded-half text-muted opacity-0 group-hover/file:opacity-100 hover:bg-fill hover:text-brightest focus-visible:opacity-100"
        >
          <Icon name="save" className="size-17" />
        </button>
      )}
      {isPeeking && facts && <FilePeek place={place} kind={facts.kind} isOwn={isOwn} />}
    </li>
  );
}
