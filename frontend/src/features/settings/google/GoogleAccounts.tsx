import { Button } from '@/components/Button.tsx';
import { TextButton } from '@/components/TextButton.tsx';
import { useFocusAfterSwap } from '@/lib/useFocusAfterSwap.ts';
import type { GoogleAccount } from '@shared/googleFiles.ts';
import type { GoogleChanges } from './useGoogleFiles.ts';

interface GoogleAccountsProps {
  accounts: GoogleAccount[];
  leaving: string;
  onLeaving: (email: string) => void;
  changes: GoogleChanges;
}

export function GoogleAccounts({ accounts, leaving, onLeaving, changes }: GoogleAccountsProps) {
  return (
    <div className="mt-26 flex flex-wrap items-center gap-x-14 gap-y-10 text-action leading-20 wrap-anywhere text-dim">
      {accounts.map(({ email }) => (
        <Account
          key={email}
          email={email}
          isLeaving={leaving === email}
          onLeaving={isLeaving => onLeaving(isLeaving ? email : '')}
          onDisconnect={() => changes.disconnect(email)}
        />
      ))}
      {!accounts.length && <TextButton onClick={changes.useAnotherKey}>Use another key</TextButton>}
    </div>
  );
}

interface AccountProps {
  email: string;
  isLeaving: boolean;
  onLeaving: (isLeaving: boolean) => void;
  onDisconnect: () => Promise<boolean>;
}

function Account({ email, isLeaving, onLeaving, onDisconnect }: AccountProps) {
  const actions = useFocusAfterSwap(isLeaving);
  async function disconnect() {
    if (await onDisconnect()) onLeaving(false);
  }
  return (
    <div className="contents" {...actions}>
      <span>{email}</span>
      {isLeaving ? (
        <>
          <Button onClick={() => onLeaving(false)}>Stay connected</Button>
          <Button look="danger" onClick={disconnect}>
            Disconnect
          </Button>
        </>
      ) : (
        <TextButton onClick={() => onLeaving(true)}>Disconnect Google</TextButton>
      )}
    </div>
  );
}
