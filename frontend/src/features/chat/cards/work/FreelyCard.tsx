import type { CSSProperties } from 'react';
import { freeFoldersSchema, type FreelyCard as Freely } from '@shared/folders.ts';
import { Switch } from '@/components/Switch.tsx';
import { callBrok } from '@/lib/api.ts';
import { cn } from '@/lib/cn.ts';
import { counted } from '@/lib/counted.ts';
import type { ChatAround } from '../../chat.ts';
import type { CardProps } from '../Card.tsx';
import { FoundFrame } from '../shared/FoundFrame.tsx';
import { usePresses } from '../shared/usePresses.ts';

export function FreelyCard({ row, around }: CardProps) {
  const freely = row.b.message?.freely;
  if (!freely) return null;
  return (
    <FoundFrame>
      <Shown freely={freely} around={around} />
    </FoundFrame>
  );
}

function Shown({ freely, around: { bot, tools } }: { freely: Freely; around: ChatAround }) {
  const { folderId, folder, asked, isOn } = freely;
  const { press } = usePresses(tools.note);
  const change = (next: boolean) =>
    callBrok('folder-freely', { agentId: bot.id, folderId, isOn: next }, freeFoldersSchema);
  return (
    <div className="max-w-freely">
      <div className="grid gap-x-60 gap-y-20 @beside-questions:grid-cols-freely">
        <div className="min-w-0">
          <p className="m-0 text-say font-semibold tracking-say tabular-nums">
            {isOn ? 'No more questions' : counted(asked.length, 'question')}
          </p>
          <p className="m-0 mt-4 text-control text-dim">
            {isOn ? 'It would not have asked you any of these' : 'You said yes to all of them'}
          </p>
          <ul className="m-0 mt-12 list-none p-0">
            {asked.map((question, place) => (
              <li
                key={place}
                style={{ '--place': place } as CSSProperties}
                className={cn(
                  'struck-line truncate py-6 text-body',
                  isOn && 'struck-through text-text-quiet',
                )}
              >
                {question}
              </li>
            ))}
          </ul>
        </div>
        <StillAsks folder={folder} />
      </div>
      <div className="mt-20 flex items-center gap-12">
        <Switch
          look="pink"
          label={`Let ${bot.name} work in ${folder} without asking`}
          isOn={isOn}
          onChange={next => void press('switch', () => change(next))}
        />
        <span aria-hidden="true" className="text-body wrap-anywhere">
          Let {bot.name} work in {folder} without asking
        </span>
      </div>
      <p className="m-0 mt-4 ps-52 text-detail text-pretty text-dim">
        Brok keeps the folder as it was before each job, so you can always go back.
      </p>
    </div>
  );
}

const StillAsks = ({ folder }: { folder: string }) => (
  <div className="min-w-0 self-end">
    <p className="m-0 pb-4 text-detail text-dim">It still asks before</p>
    <ul className="m-0 list-none p-0 text-control *:border-t *:border-line *:py-9 *:first:border-t-0">
      <li>Putting anything on the internet</li>
      <li>Deleting something it did not make</li>
      <li className="wrap-anywhere">Touching anything outside {folder}</li>
    </ul>
  </div>
);
