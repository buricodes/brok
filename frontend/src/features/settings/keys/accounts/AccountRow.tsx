import type { Account, PlanMeter } from '@shared/accounts.ts';
import { Button } from '@/components/Button.tsx';
import { InUse } from '@/components/InUse.tsx';
import { Logo } from '@/components/Logo.tsx';
import { cn } from '@/lib/cn.ts';
import { useKeptState } from '@/lib/useKeptState.ts';
import { SettingRow } from '../../SettingRow.tsx';
import { nameOf, noteOf } from './accountInWords.ts';
import { AccountName } from './AccountName.tsx';

const NEARLY_USED = 80;

interface AccountRowProps {
  account: Account;
  week?: PlanMeter;
  isAsked: boolean;
  onUse: () => void;
  onRemove: () => void;
  onRename: (label: string) => Promise<void>;
}

export function AccountRow({ account, week, isAsked, onUse, onRemove, onRename }: AccountRowProps) {
  const { id, kind, current, status } = account;
  const [isRenaming, setIsRenaming] = useKeptState(`accounts.renaming.${id}`, false);
  const canRemove = !current && (kind === 'brok' || kind === 'key');
  return (
    <SettingRow
      picture={<Logo name={kind === 'key' ? 'Anthropic' : 'Claude'} />}
      title={nameOf(account)}
      note={noteOf(account)}
      menuFor={canRemove ? { 'data-account-row': id } : undefined}
    >
      {week && <WeekMeter week={week} />}
      {!isRenaming && (
        <Button look="quiet" onClick={() => setIsRenaming(true)}>
          Rename
        </Button>
      )}
      {canRemove && (
        <Button look={isAsked ? 'danger' : 'quiet'} onClick={onRemove}>
          {isAsked ? 'Sign out and remove' : 'Remove'}
        </Button>
      )}
      {isRenaming && (
        <AccountName
          label={account.label ?? ''}
          onRename={label => void onRename(label).then(() => setIsRenaming(false))}
        />
      )}
      {!isRenaming && current && <InUse />}
      {!isRenaming && !current && status.loggedIn && <Button onClick={onUse}>Use this one</Button>}
    </SettingRow>
  );
}

function WeekMeter({ week: { label, percent } }: { week: PlanMeter }) {
  return (
    <div className="w-170">
      <div className="h-4 overflow-hidden rounded-bar bg-track">
        <i
          className={cn(
            'block h-full origin-left rounded-bar transition-transform duration-350 ease-glide',
            percent >= NEARLY_USED ? 'bg-amber' : 'bg-text',
          )}
          style={{ transform: `scaleX(${Math.min(1, percent / 100)})` }}
        />
      </div>
      <small className="mt-5 block text-note wrap-anywhere text-dim tabular-nums">
        {`${percent}% ${/week/i.test(label) ? 'of the week' : ''} used`}
      </small>
    </div>
  );
}
