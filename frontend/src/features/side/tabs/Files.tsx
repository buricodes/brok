import type { ReactNode } from 'react';
import type { BotFileInfo } from '@shared/sidePanel.ts';
import { fileAddress } from '@/lib/fileAddress.ts';
import { OPEN_HINT, PathButton } from '../PathButton.tsx';
import type { SideActions, SideBot } from '../sidePanel.ts';
import { SideIcon } from '../SideIcon.tsx';
import { dayWords, sizeWords } from '../words.ts';

export const FilesNote = ({ children }: { children: ReactNode }) => (
  <div className="py-6 text-center text-label text-text-quiet">{children}</div>
);

type FilesProps = Pick<SideActions, 'onProblem'> & { bot: SideBot; files: BotFileInfo[] };

export function Files({ bot, files, onProblem }: FilesProps) {
  if (!files.length)
    return (
      <div className="mt-24">
        <FilesNote>{`Nothing here yet. Files ${bot.name} makes will show up here.`}</FilesNote>
      </div>
    );
  return (
    <div className="flex flex-col gap-2">
      {files.map(file => (
        <PathButton
          key={file.path}
          path={file.path}
          agentId={bot.id}
          title={OPEN_HINT}
          onProblem={onProblem}
          className="flex w-full items-center gap-12 rounded-row px-8 py-7 text-left hover:bg-fill-faint"
        >
          <FilePicture file={file} />
          <span className="flex min-w-0 flex-col">
            <b className="truncate text-detail leading-22 font-medium">{file.name}</b>
            <small className="text-label leading-22 text-text-faint">
              {`${dayWords(file.at)} · ${sizeWords(file.size)}`}
            </small>
          </span>
        </PathButton>
      ))}
    </div>
  );
}

const FilePicture = ({ file }: { file: BotFileInfo }) =>
  file.image ? (
    <img
      src={fileAddress(file.path)}
      alt=""
      loading="lazy"
      className="size-40 flex-none rounded-segment bg-raised object-cover outline-1 -outline-offset-1 outline-picture"
    />
  ) : (
    <span className="grid size-40 flex-none place-items-center rounded-segment bg-raised text-text-quiet">
      <SideIcon name="file" className="size-18" />
    </span>
  );
