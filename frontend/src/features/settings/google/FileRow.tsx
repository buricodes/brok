import type { GoogleFile } from '@shared/googleFiles.ts';
import { Button } from '@/components/Button.tsx';
import { Icon } from '@/components/Icon.tsx';
import { cn } from '@/lib/cn.ts';
import { AccessRow } from '../access/AccessRow.tsx';
import { BotAccess, type Team } from '../access/BotAccess.tsx';
import { RowActions } from '../access/RowActions.tsx';
import { FILE_DRAWINGS } from '@/lib/fileDrawings.ts';
import { aboutFile } from './fileWords.ts';
import { ModeChoice } from './ModeChoice.tsx';
import type { GoogleChanges } from './useGoogleFiles.ts';

interface FileRowProps extends Team {
  file: GoogleFile;
  place: number;
  isNew: boolean;
  showsAccount: boolean;
  isLeaving: boolean;
  onLeaving: (isLeaving: boolean) => void;
  changes: GoogleChanges;
}

export function FileRow({ file, place, isNew, showsAccount, isLeaving, ...rest }: FileRowProps) {
  const { onLeaving, changes } = rest;
  const { id, name, kind, gone: isGone } = file;
  const { color, shape } = FILE_DRAWINGS[kind];

  async function takeAway() {
    if (await changes.takeAway(id)) onLeaving(false);
  }

  return (
    <AccessRow
      data-google-file={id}
      place={place}
      isNew={isNew}
      className="grid-cols-[28px_minmax(0,1fr)_32px] broad:grid-cols-[28px_minmax(120px,1fr)_auto_146px_32px]"
    >
      <span
        className={cn(
          'grid place-items-center transition-[filter] duration-200 ease-[ease]',
          isGone && 'opacity-50 grayscale-100',
        )}
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill={color} aria-hidden="true">
          <path d={shape} />
        </svg>
      </span>
      <button
        type="button"
        title={name}
        onClick={() => changes.open(id)}
        className="group/file min-h-44 min-w-0 rounded-segment"
      >
        <b className="block truncate text-control font-strong decoration-underline underline-offset-3 group-hover/file:underline">
          {name}
        </b>
        <small
          className={cn(
            'block overflow-hidden text-note text-ellipsis',
            isGone ? 'whitespace-normal text-amber' : 'whitespace-nowrap text-dim',
          )}
        >
          {aboutFile(file, showsAccount)}
        </small>
      </button>
      {isLeaving ? (
        <RowActions>
          <Button onClick={() => onLeaving(false)}>Keep it</Button>
          <Button look="danger" aria-label={`Take ${name} away from your Bots`} onClick={takeAway}>
            Take it away
          </Button>
        </RowActions>
      ) : (
        <FileUse file={file} {...rest} />
      )}
    </AccessRow>
  );
}

type FileUseProps = Pick<FileRowProps, 'file' | 'onLeaving' | 'changes' | keyof Team>;

function FileUse({ file, onLeaving, changes, ...team }: FileUseProps) {
  const { id, name, bots, mode } = file;
  return (
    <>
      <BotAccess
        label={`Who may use ${name}`}
        thing={name}
        allowed={bots}
        onChange={allowed => changes.allow(id, allowed)}
        {...team}
      />
      <ModeChoice fileName={name} value={mode} onChange={next => changes.setMode(id, next)} />
      <button
        type="button"
        aria-label={`Take ${name} away`}
        onClick={() => onLeaving(true)}
        className="col-3 row-1 grid size-32 place-items-center rounded-button text-close transition-colors duration-120 hover:text-brightest broad:col-auto broad:row-auto"
      >
        <Icon name="cross" className="size-14" />
      </button>
    </>
  );
}
