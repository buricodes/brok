import { memo } from 'react';
import { fileChangeSchema, type FileChange } from '@shared/askCards.ts';
import type { FileKind } from '@shared/googleFiles.ts';
import { TeamFace } from '@/components/TeamFace.tsx';
import { cn } from '@/lib/cn.ts';
import { FILE_DRAWINGS } from '@/lib/fileDrawings.ts';
import type { CardProps } from '../Card.tsx';
import { AskCard, AskFault, AskWords } from '../AskCard.tsx';
import { ChangeButtons } from './ChangeButtons.tsx';
import { ChangedCells } from './ChangedCells.tsx';
import { ChangedText } from './ChangedText.tsx';
import { noteOf } from './changeWords.ts';

const CLOSED: FileChange['status'][] = ['no', 'gone', 'undone', 'unsure'];

export const FileChangeCard = memo(function FileChangeCard({ row, around }: CardProps) {
  const { bot, mainBot } = around;
  const { data: change } = fileChangeSchema.safeParse(row.b.message?.ask);
  if (!change) return null;
  const { status, name, fault } = change;
  const isClosed = CLOSED.includes(status);
  return (
    <AskCard className="flex max-w-660 gap-12">
      <div className="size-32 flex-none">
        <TeamFace mate={bot} mainBot={mainBot} size={32} />
      </div>
      <div className="min-w-0 flex-1 pt-2">
        <h4
          className={cn(
            'm-0 flex min-w-0 animate-ask-in items-center gap-10 tracking-ask text-balance wrap-anywhere',
            isClosed ? 'text-control leading-24 font-medium text-dim' : 'text-heading font-semibold',
          )}
        >
          <FileDrawing kind={change.kind} />
          <span title={name} className="min-w-0 overflow-hidden text-ellipsis">
            {name}
          </span>
        </h4>
        <AskWords
          key={status}
          role="status"
          look={isClosed ? 'closed' : status === 'saving' ? 'busy' : 'plain'}
        >
          {noteOf(change, bot.name)}
        </AskWords>
        {fault && <AskFault role="alert">{fault}</AskFault>}
        {change.risky && status === 'ask' && <Reach places={change.reach} />}
        {!isClosed && <Changes key={`changes-${status}`} change={change} rowId={row.id} />}
        <ChangeButtons change={change} rowId={row.id} botId={bot.id} />
      </div>
    </AskCard>
  );
});

function FileDrawing({ kind }: { kind: FileKind }) {
  const { color, shape } = FILE_DRAWINGS[kind];
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill={color} aria-hidden="true" className="flex-none">
      <path d={shape} />
    </svg>
  );
}

const Reach = ({ places }: { places: FileChange['reach'] }) => (
  <>
    <AskFault>
      One of these formulas loads something from the internet and could send what is in the sheet. Say yes
      only if you know why.
    </AskFault>
    {places.map(({ at, v: formula }) => (
      <p
        key={at}
        className="mx-0 mt-4 mb-0 w-fit animate-ask-words text-closed-ask text-pretty wrap-anywhere text-legend"
      >
        <b className="font-semibold text-text">{at}</b>{' '}
        <code className="text-label leading-21 text-text">{formula}</code>
      </p>
    ))}
  </>
);

function Changes({ change, rowId }: { change: FileChange; rowId: string }) {
  const { grids, spots = [], more, status } = change;
  const isDone = status === 'done';
  if (!grids) return <ChangedText spots={spots} isDone={isDone} rowId={rowId} />;
  return (
    <>
      {grids.map((part, place) => (
        <ChangedCells
          key={place}
          part={part}
          isNamed={grids.length > 1 || part.tab !== 'Sheet1'}
          isDone={isDone}
        />
      ))}
      {more > 0 && <AskWords look="more">{`and ${more} more ${more === 1 ? 'cell' : 'cells'}`}</AskWords>}
    </>
  );
}
