import { FileThumb } from '@/components/files/FileThumb.tsx';
import { cn } from '@/lib/cn.ts';
import { counted } from '@/lib/counted.ts';
import { QuietButton } from './QuietButton.tsx';
import type { ChatFile } from './chatFile.ts';
import { useOpenFile } from './useOpenFile.ts';

const LEANS = [
  '-translate-x-5 -rotate-9 group-hover/pile:-translate-x-10 group-hover/pile:-rotate-16',
  'translate-x-5 rotate-7 group-hover/pile:translate-x-10 group-hover/pile:rotate-14',
  '',
];
const LONGEST_WAIT = 12;

interface FilePileProps {
  files: ChatFile[];
  isOwn: boolean;
  isOpen: boolean;
  onToggle: () => void;
}

export function FilePile({ files, isOwn, isOpen, onToggle }: FilePileProps) {
  const side = isOwn ? 'self-end' : 'self-start';
  if (!isOpen)
    return (
      <button
        type="button"
        aria-expanded={false}
        onClick={onToggle}
        className={cn(
          'group/pile flex items-center gap-14 rounded-row px-4 pt-6 pb-8 text-detail text-muted hover:text-text',
          side,
        )}
      >
        <span>{counted(files.length, 'file')}</span>
        <span className="relative h-38 w-50">
          {files.slice(0, LEANS.length).map(({ id, name, place, folder }, order) => (
            <span
              key={id}
              className={cn('pile-motion absolute bottom-1 left-11 origin-bottom', LEANS[order])}
            >
              <FileThumb place={place} name={name} isFolder={folder} />
            </span>
          ))}
        </span>
      </button>
    );
  return (
    <>
      <ul
        className={cn(
          'm-0 grid w-full max-w-560 list-none grid-cols-3 gap-x-14 gap-y-2 p-0 max-wide:grid-cols-2',
          side,
        )}
      >
        {files.map((file, order) => (
          <Unfolded key={file.id} file={file} wait={Math.min(order, LONGEST_WAIT)} />
        ))}
      </ul>
      <div className={side}>
        <QuietButton onClick={onToggle}>Show less</QuietButton>
      </div>
    </>
  );
}

function Unfolded({ file, wait }: { file: ChatFile; wait: number }) {
  const { path, isGone, open } = useOpenFile(file);
  const { name, place, folder } = file;
  return (
    <li className="min-w-0 motion-safe:animate-unfold" style={{ '--wait': wait }}>
      <button
        type="button"
        title={isGone ? `${name} is not there any more` : name}
        data-path={path}
        disabled={isGone}
        onClick={open}
        className="flex min-h-38 w-full items-center gap-8 rounded-field px-6 py-3 text-start text-small hover:bg-rule-faint disabled:text-text-faint focus-visible:outline-2 focus-visible:outline-blue"
      >
        <FileThumb place={place} name={name} isFolder={folder} size="grid" />
        <span className="truncate">{name}</span>
      </button>
    </li>
  );
}
