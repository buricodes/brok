import { Button } from '@/components/Button.tsx';
import { Logo } from '@/components/Logo.tsx';
import { MovingBars } from '@/components/MovingBars.tsx';
import { ProblemNote } from '@/components/ProblemNote.tsx';
import { TextButton } from '@/components/TextButton.tsx';
import { wordsOf } from '@/lib/saving.ts';
import { SettingRow } from '../../SettingRow.tsx';
import { SettingsSection } from '../../SettingsSection.tsx';
import { AccountRow } from './AccountRow.tsx';
import { WaitingAccount } from './WaitingAccount.tsx';
import { isWorthShowing, weekOf } from './accountInWords.ts';
import { useAccountChanges, useAccounts, usePlanMeters } from './useAccounts.ts';

interface ClaudeAccountsProps {
  savedKey?: string;
  asked: string;
  onAsk: (id: string) => void;
  onAccountChanged: () => void;
  onSaid: (message: string) => void;
}

export function ClaudeAccounts({ savedKey, asked, onAsk, onAccountChanged, onSaid }: ClaudeAccountsProps) {
  const { data, error } = useAccounts();
  const { data: meters } = usePlanMeters();
  const changes = useAccountChanges(onSaid);
  const tell = (problem: unknown) => onSaid(wordsOf(problem));

  function remove(id: string) {
    if (asked !== id) return onAsk(id);
    onAsk('');
    changes.remove(id).catch(tell);
  }

  return (
    <SettingsSection
      title="Claude accounts"
      control={
        <TextButton disabled={!!changes.signingIn} onClick={() => changes.add().catch(tell)}>
          Add an account
        </TextButton>
      }
    >
      {!data && error && <ProblemNote message={error.message} />}
      {!data && !error && <WaitingAccount />}
      {data?.accounts
        .filter(account => isWorthShowing(account, savedKey))
        .map(account => (
          <AccountRow
            key={account.id}
            account={account}
            week={weekOf(meters?.[account.id] ?? [])}
            isAsked={asked === account.id}
            onUse={() => changes.use(account.id).then(onAccountChanged, tell)}
            onRemove={() => remove(account.id)}
            onRename={label => changes.rename(account.id, label).catch(tell)}
          />
        ))}
      {data && changes.signingIn && (
        <SettingRow
          picture={<Logo name="Claude" />}
          title="Finish signing in in your browser"
          note="This list updates by itself when you are done"
        >
          <MovingBars />
          <Button look="quiet" onClick={() => changes.cancel().catch(tell)}>
            Cancel
          </Button>
        </SettingRow>
      )}
    </SettingsSection>
  );
}
