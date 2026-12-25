import { CrossIcon } from '@/components/files/CrossIcon.tsx';
import { FileSummary, SmallLine } from '@/components/files/FileSummary.tsx';
import { MediaButton } from '@/components/files/MediaButton.tsx';
import { PasteSheet } from '@/components/files/PasteSheet.tsx';
import { cn } from '@/lib/cn.ts';
import { fileAddress } from '@/lib/fileAddress.ts';
import { mediaKindOf, nameOfPaste, wordCountInWords } from '@/lib/files.ts';
import type { FileThing } from '../composer.ts';

interface FileTileProps {
  file: FileThing;
  onRemove: () => void;
  onBroken: () => void;
  onPutBack: () => void;
}

const TILE = 'tile-motion arriving-tile relative flex-none text-start';
const IN_A_PICTURE = 'absolute top-4 right-4 bg-remove text-white hover:bg-black';
const IN_A_TILE = 'text-text-quiet hover:bg-fill hover:text-text';

export function FileTile({ file, onRemove, onBroken, onPutBack }: FileTileProps) {
  const isAdding = !file.path;
  const kind = file.pasted ? '' : mediaKindOf(file);
  const marks = { 'aria-busy': isAdding };
  const progress = isAdding && <UploadRing done={file.done ?? 0} />;
  if (file.pasted)
    return (
      <div
        {...marks}
        className={cn(
          TILE,
          'flex w-full items-center gap-12 py-8 ps-8 pe-40 max-wide:flex-wrap max-wide:gap-y-0',
        )}
      >
        <PasteTile file={file} onPutBack={onPutBack} />
        {progress}
        <RemoveButton name={file.name} className={IN_A_TILE} onRemove={onRemove} />
      </div>
    );
  if (kind)
    return (
      <div
        {...marks}
        className={cn(
          TILE,
          "size-64 overflow-hidden rounded-menu bg-fill after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:shadow-picture after:content-['']",
        )}
      >
        <MediaButton
          kind={kind}
          address={file.thumb || fileAddress(file.path)}
          name={file.name}
          isAdding={isAdding}
          onBroken={onBroken}
        />
        {progress}
        <RemoveButton name={file.name} className={IN_A_PICTURE} onRemove={onRemove} />
      </div>
    );
  return (
    <div
      {...marks}
      title={file.folder ? file.path : undefined}
      className={cn(TILE, 'flex h-64 w-236 max-w-full items-center gap-10 rounded-menu bg-fill ps-12 pe-10')}
    >
      <FileSummary file={file} isAdding={isAdding} />
      {progress}
      <RemoveButton name={file.name} className={cn(IN_A_TILE, '-me-2 mt-8 self-start')} onRemove={onRemove} />
    </div>
  );
}

function PasteTile({ file, onPutBack }: Pick<FileTileProps, 'file' | 'onPutBack'>) {
  const { name, words = 0, start = '', isNew } = file;
  return (
    <>
      <PasteSheet isNew={isNew} corner="after:paper-corner" />
      <span className="min-w-0 flex-1 max-wide:basis-120">
        <b className="block text-small font-medium whitespace-pre">{nameOfPaste(name)}</b>
        <SmallLine>{`${wordCountInWords(words)}. Starts with “${start}”`}</SmallLine>
      </span>
      <button
        type="button"
        onClick={onPutBack}
        className="wordy-quick-motion me-2 min-h-30 flex-none rounded-button px-9 text-note font-medium text-text-soft hover:bg-quick-hover hover:text-text active:scale-96 max-wide:order-3 max-wide:ms-52"
      >
        Put it back as text
      </button>
    </>
  );
}

const UploadRing = ({ done }: { done: number }) => (
  <i className="upload-ring absolute top-20 left-20 z-1 size-24 rounded-half" style={{ '--done': done }} />
);

interface RemoveButtonProps {
  name: string;
  className: string;
  onRemove: () => void;
}

const RemoveButton = ({ name, className, onRemove }: RemoveButtonProps) => (
  <button
    type="button"
    aria-label={`Remove ${name}`}
    onClick={onRemove}
    className={cn(
      'remove-motion z-2 grid size-20 flex-none place-items-center rounded-half *:[svg]:size-12 before:absolute before:-inset-6 before:content-[""] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue active:scale-96',
      !className.includes('absolute') && 'relative',
      className,
    )}
  >
    <CrossIcon />
  </button>
);
