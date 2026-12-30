import { useState } from 'react';
import type { Login } from '@shared/logins.ts';
import { Button } from '@/components/Button.tsx';
import { Fold } from '@/components/Fold.tsx';
import { ProblemNote } from '@/components/ProblemNote.tsx';
import { useRememberedCount } from '@/lib/useRememberedCount.ts';
import type { Team } from '../access/BotAccess.tsx';
import { ListHeader } from '../access/ListHeader.tsx';
import { useNewIds } from '../access/useNewIds.ts';
import { SettingsPage } from '../SettingsPage.tsx';
import { AddLogin } from './AddLogin.tsx';
import { LoginRow, type RowStep } from './LoginRow.tsx';
import { WaitingLogins } from './WaitingLogins.tsx';
import { useLoginChanges, useLogins } from './useLogins.ts';

const USUAL_ROWS = 2;

interface LoginsSettingsProps extends Team {
  onSaid: (message: string) => void;
}

export function LoginsSettings(props: LoginsSettingsProps) {
  const { data, error } = useLogins();
  const rows = useRememberedCount('logins', USUAL_ROWS, data?.logins.length);
  return (
    <SettingsPage
      title="Logins"
      description="Your Bots can sign in with these. Brok types them, so a Bot is never given a password."
    >
      {data && <YourLogins logins={data.logins} {...props} />}
      {!data && error && <ProblemNote message={error.message} />}
      {!data && !error && <WaitingLogins rows={rows} />}
    </SettingsPage>
  );
}

function YourLogins({ logins, onSaid, ...team }: LoginsSettingsProps & { logins: Login[] }) {
  const changes = useLoginChanges(onSaid);
  const isNew = useNewIds(logins.map(login => login.id));
  const [isAdding, setIsAdding] = useState(false);
  const [managing, setManaging] = useState('');
  const [changing, setChanging] = useState('');
  const stepOf = (id: string): RowStep => (managing === id ? 'manage' : changing === id ? 'password' : 'use');

  function goTo(id: string, step: RowStep) {
    setManaging(step === 'manage' ? id : '');
    if (step !== 'manage') setChanging(step === 'password' ? id : '');
  }

  return (
    <>
      <ListHeader title="Your logins">
        <Button aria-expanded={isAdding} onClick={() => setIsAdding(!isAdding)}>
          {isAdding ? 'Close' : 'Add a login'}
        </Button>
      </ListHeader>
      <Fold isOpen={isAdding} isKept>
        <AddLogin isOpen={isAdding} onAdd={changes.add} onDone={() => setIsAdding(false)} />
      </Fold>
      {logins.map((login, place) => (
        <LoginRow
          key={login.id}
          login={login}
          place={place}
          isNew={isNew(login.id)}
          step={stepOf(login.id)}
          onStep={step => goTo(login.id, step)}
          changes={changes}
          {...team}
        />
      ))}
      {logins.length ? (
        <p className="mt-16 max-w-hint text-action leading-19 text-pretty text-dim">
          Click a face to let that Bot use a login. Brok types it only on the website it belongs to, so a
          copied page gets nothing.
        </p>
      ) : (
        <p className="mt-14 max-w-note text-pretty text-dim">
          Nothing here yet. Add a login, or wait until a Bot needs one: it asks you in its chat, and the login
          lands here.
        </p>
      )}
    </>
  );
}
