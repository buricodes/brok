import { useState } from 'react';
import { checkOpenedSchema, type Check } from '@shared/checks.ts';
import { TeamFace } from '@/components/TeamFace.tsx';
import { TextButton } from '@/components/TextButton.tsx';
import { callBrok } from '@/lib/api.ts';
import { cn } from '@/lib/cn.ts';
import { doneSchema } from '@/lib/saving.ts';
import { botIn, type ChatAround } from '../chat.ts';
import { CardButton } from '../cards/shared/CardButton.tsx';
import { usePresses } from '../cards/shared/usePresses.ts';
import { saidOf } from './checkWords.ts';
import { Proof } from './Proof.tsx';

const RECENT_MS = 30 * 60_000;

function pictureToShow({ wishes, state }: Check, pointed: number) {
  if (wishes[pointed]?.picture) return pointed;
  const missing = wishes.findIndex(wish => wish.state === 'missing' && wish.picture);
  if (state !== 'checking' && missing >= 0) return missing;
  return wishes.findLastIndex(wish => wish.picture && wish.state !== 'open');
}

interface CheckResultProps {
  rowId: string;
  check: Check;
  pointed: number;
  writtenAt: number;
  around: ChatAround;
}

export function CheckResult({ rowId, check, pointed, writtenAt, around }: CheckResultProps) {
  const { bot, mainBot } = around;
  const [isFolded, setIsFolded] = useState(
    () => check.state === 'stopped' || (check.state === 'done' && Date.now() - writtenAt > RECENT_MS),
  );
  const { title, note } = saidOf(check, bot.name);
  const shown = pictureToShow(check, pointed);
  const hasPicture = shown >= 0;
  const isShown = hasPicture && (!isFolded || pointed >= 0);
  return (
    <div className="@container mt-18 w-full max-w-check self-start text-text">
      <div className={cn('grid items-end gap-x-44 gap-y-16', isShown && '@beside-proof:grid-cols-check')}>
        <div className="min-w-0">
          <div className="mb-10 size-28">
            <TeamFace mate={botIn(around, check.by.id)} mainBot={mainBot} size={28} />
          </div>
          <div role="status">
            <p className="m-0 text-lead font-medium tracking-lead text-balance wrap-anywhere">{title}</p>
            {note && <p className="m-0 mt-4 text-detail text-pretty wrap-anywhere text-dim">{note}</p>}
          </div>
          <CheckButtons rowId={rowId} check={check} around={around}>
            {hasPicture && isFolded && (
              <TextButton onClick={() => setIsFolded(false)}>See the pictures</TextButton>
            )}
          </CheckButtons>
        </div>
        {isShown && <Proof wishes={check.wishes} shown={shown} />}
      </div>
    </div>
  );
}

interface CheckButtonsProps {
  rowId: string;
  check: Check;
  around: ChatAround;
  children?: React.ReactNode;
}

function CheckButtons({ rowId, check: { state, wishes, open }, around, children }: CheckButtonsProps) {
  const { bot, tools } = around;
  const { press, isBusy } = usePresses(tools.note);
  const which = { agentId: bot.id, rowId };
  const isMissing = wishes.some(wish => wish.state === 'missing');
  const isRunning = state === 'waiting' || state === 'checking';
  async function openIt() {
    const { asleep } = await callBrok('check-open', which, checkOpenedSchema);
    if (asleep) tools.note(`It is not running. Ask ${bot.name} to start it.`);
  }
  return (
    <div className="mt-14 flex flex-wrap empty:hidden items-center gap-x-14 gap-y-6">
      {state === 'done' && open && (
        <CardButton look="primary" disabled={isBusy('open')} onClick={() => void press('open', openIt)}>
          Open it
        </CardButton>
      )}
      {isMissing && (state === 'missing' || state === 'done') && (
        <CardButton
          disabled={isBusy('leave')}
          onClick={() => void press('leave', () => callBrok('check-leave', which, doneSchema))}
        >
          {wishes.filter(wish => wish.state === 'missing').length === 1
            ? 'Leave that out'
            : 'Leave those out'}
        </CardButton>
      )}
      {isRunning && (
        <TextButton
          disabled={isBusy('stop')}
          onClick={() => void press('stop', () => callBrok('check-stop', which, doneSchema))}
        >
          Skip the check
        </TextButton>
      )}
      {children}
    </div>
  );
}
