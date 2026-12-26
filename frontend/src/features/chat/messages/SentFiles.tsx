import { memo, useState, type MouseEvent } from 'react';
import type { ChatRow } from '@shared/chat.ts';
import { cn } from '@/lib/cn.ts';
import { KeepChatAtEnd } from '@/components/KeepChatAtEnd.tsx';
import { FileIcon } from '@/components/files/FileIcon.tsx';
import { SmallLine } from '@/components/files/FileSummary.tsx';
import { MediaButton } from '@/components/files/MediaButton.tsx';
import { PasteSheet } from '@/components/files/PasteSheet.tsx';
import { fileAddress } from '@/lib/fileAddress.ts';
import { isPlainPress, useWindowActions } from '@/lib/windowActions.ts';
import { FileList } from '../files/FileList.tsx';
import {
  aboutFile,
  isPastedText,
  isPlayable,
  mediaKindOf,
  nameOfPaste,
  wordCountInWords,
  type ShownFile,
} from '@/lib/files.ts';

interface SentFile extends ShownFile {
  id: string;
  words?: number;
  width?: number;
  height?: number;
}
interface FilesProps {
  files: SentFile[];
  onBroken: (id: string) => void;
}

const TALLEST = 420;
const hasSameFiles = (before: { files: ChatRow[] }, now: { files: ChatRow[] }) =>
  before.files.length === now.files.length && before.files.every((row, place) => row === now.files[place]);

export const SentFiles = memo(function SentFiles({ files: rows }: { files: ChatRow[] }) {
  const [brokenIds, setBrokenIds] = useState<string[]>([]);
  const files = rows.map(({ id, b }) => ({
    ...b,
    id,
    path: b.file_path,
    broken: b.broken || brokenIds.includes(id),
  }));
  const media = files.filter(file => mediaKindOf(file));
  const [pasted, documents] = splitPasted(files.filter(file => !mediaKindOf(file)));
  const markBroken = (id: string) => setBrokenIds(ids => [...ids, id]);
  const [first] = media;
  return (
    <KeepChatAtEnd within={140}>
      <div data-message="own" className="@container flex flex-col items-end gap-6 pt-10 pb-2">
        {first && media.length === 1 ? (
          <OnlyMedia file={first} onBroken={() => markBroken(first.id)} />
        ) : (
          <Tiles files={media} onBroken={markBroken} />
        )}
        <Tiles files={pasted} onBroken={markBroken} />
        {documents.length > 0 && <FileList files={documents.map(chatFileOf)} isOwn />}
      </div>
    </KeepChatAtEnd>
  );
}, hasSameFiles);

function splitPasted(files: SentFile[]): [pasted: SentFile[], documents: SentFile[]] {
  return [files.filter(({ name }) => isPastedText(name)), files.filter(({ name }) => !isPastedText(name))];
}
const chatFileOf = ({ name = 'File', path = '', ...file }: SentFile) => ({
  ...file,
  name,
  path,
  place: path,
});

const Tiles = ({ files, onBroken }: FilesProps) =>
  files.length > 0 && (
    <div className="flex max-w-sent-files flex-wrap justify-end gap-6">
      {files.map(file => (
        <Tile key={file.id} file={file} onBroken={() => onBroken(file.id)} />
      ))}
    </div>
  );

const PRESSABLE =
  'tile-motion relative flex flex-none items-center bg-fill text-start text-text active:scale-96 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue';

function useReveal({ path }: SentFile) {
  const { revealFile } = useWindowActions();
  return (event: MouseEvent) => path && revealFile(path, isPlainPress(event));
}

function Tile({ file, onBroken }: { file: SentFile; onBroken: () => void }) {
  const kind = mediaKindOf(file);
  if (kind)
    return (
      <div className="relative size-158 flex-none overflow-hidden rounded-panel bg-fill after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:shadow-picture after:content-['']">
        <MediaButton
          kind={kind}
          address={fileAddress(file.path)}
          name={file.name}
          isLarge
          onBroken={onBroken}
        />
      </div>
    );
  return <PastedText file={file} />;
}

function PastedText({ file }: { file: SentFile }) {
  const reveal = useReveal(file);
  return (
    <button
      type="button"
      data-path={file.path}
      onClick={reveal}
      title="Click to open"
      className={cn(
        PRESSABLE,
        'gap-12 rounded-bubble bg-fill-strong py-9 ps-10 pe-16 max-wide:flex-wrap max-wide:gap-y-0',
      )}
    >
      <PasteSheet corner="after:paper-corner-sent" />
      <span className="min-w-0 flex-1 max-wide:basis-120">
        <b className="block text-small font-medium whitespace-pre">{nameOfPaste(file.name)}</b>
        <SmallLine>{file.words ? wordCountInWords(file.words) : aboutFile(file)}</SmallLine>
      </span>
    </button>
  );
}

function OnlyMedia({ file, onBroken }: { file: SentFile; onBroken: () => void }) {
  const { lookCloser } = useWindowActions();
  const address = fileAddress(file.path);
  if (mediaKindOf(file) === 'image')
    return (
      <button
        type="button"
        data-look={address}
        onClick={() => lookCloser(address, 'image', file.name ?? '')}
        aria-label={`Open ${file.name}`}
        className="relative block max-w-picture cursor-zoom-in overflow-hidden rounded-bubble after:absolute after:inset-0 after:rounded-[inherit] after:shadow-picture after:content-[''] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue"
      >
        <img
          src={address}
          alt=""
          onError={onBroken}
          className="block h-auto max-h-420 w-auto max-w-full"
          style={spaceFor(file)}
        />
      </button>
    );
  if (isPlayable(file))
    return (
      <video
        src={address}
        controls
        playsInline
        preload="metadata"
        className="block h-auto max-h-420 w-auto max-w-picture cursor-zoom-in rounded-bubble"
      />
    );
  return (
    <a
      href={address || undefined}
      target="_blank"
      rel="noreferrer"
      className="inline-flex max-w-340 items-center gap-8 rounded-menu bg-raised px-14 py-9 text-control leading-22 text-text no-underline hover:bg-raised-hover"
    >
      <FileIcon name="file" className="size-18 flex-none text-text-soft" />
      <span className="truncate">{file.name || 'File'}</span>
    </a>
  );
}

function spaceFor({ width, height }: SentFile) {
  if (!width || !height) return undefined;
  const shown = Math.round(Math.min(TALLEST, width, (TALLEST * width) / height));
  return { width: shown, aspectRatio: `${width}/${height}` };
}
