import { useRef, useState } from 'react';
import { ProblemNote } from '@/components/ProblemNote.tsx';
import { prefersLessMotion } from '@/lib/prefersLessMotion.ts';
import { useKeptState } from '@/lib/useKeptState.ts';
import { SettingsPage } from '../SettingsPage.tsx';
import { SettingsSection } from '../SettingsSection.tsx';
import { useKeys } from '../useKeyServices.ts';
import { ClaudeAccounts } from './accounts/ClaudeAccounts.tsx';
import { KeysTable } from './KeysTable.tsx';
import { PasteKey } from './PasteKey.tsx';
import { MARKS_EXPLAINED } from './services.ts';
import { useKeyChanges } from './useKeys.ts';
import { WaitingKeys } from './WaitingKeys.tsx';
import { usePastedKey } from './usePastedKey.ts';

interface KeysSettingsProps {
  onGoTo: (page: string) => void;
  onAccountChanged: () => void;
  onSaid: (message: string) => void;
}

export function KeysSettings({ onGoTo, onAccountChanged, onSaid }: KeysSettingsProps) {
  const { data, error } = useKeys();
  const services = data?.keys ?? [];
  const changes = useKeyChanges();
  const pasted = usePastedKey({ services, changes, onSaid });
  const [opened, setOpened] = useKeptState('keys.opened', '');
  const [asked, setAsked] = useState('');
  const field = useRef<HTMLInputElement>(null);

  function want(service: string) {
    pasted.want(service);
    setOpened('');
    field.current
      ?.closest('[data-settings-page]')
      ?.scrollTo({ top: 0, behavior: prefersLessMotion() ? 'auto' : 'smooth' });
    field.current?.focus({ preventScroll: true });
  }

  return (
    <SettingsPage
      title="Accounts and keys"
      description="Everything Brok signs in to, in one place. Keys stay in the keychain and Bots never see them."
    >
      <PasteKey field={field} pasted={pasted} onSaid={onSaid} />
      <ClaudeAccounts
        savedKey={services.find(({ id }) => id === 'anthropic')?.last4}
        asked={asked}
        onAsk={setAsked}
        onAccountChanged={onAccountChanged}
        onSaid={onSaid}
      />
      <SettingsSection title="Keys" description={MARKS_EXPLAINED}>
        {!data && error && <ProblemNote message={error.message} />}
        {!data && !error && <WaitingKeys />}
        {data && (
          <KeysTable
            services={services}
            added={pasted.added}
            opened={opened}
            asked={asked}
            changes={changes}
            onOpen={service => {
              setOpened(service);
              setAsked('');
            }}
            onAsk={setAsked}
            onWant={want}
            onGoTo={onGoTo}
            onSaid={onSaid}
          />
        )}
      </SettingsSection>
    </SettingsPage>
  );
}
