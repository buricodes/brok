import type { Login } from '@shared/logins.ts';
import { Button } from '@/components/Button.tsx';
import { Icon } from '@/components/Icon.tsx';
import { AccessRow } from '../access/AccessRow.tsx';
import { BotAccess, type Team } from '../access/BotAccess.tsx';
import { RowActions } from '../access/RowActions.tsx';
import { NewPassword } from './NewPassword.tsx';
import { SiteLogo } from './SiteLogo.tsx';
import type { LoginChanges } from './useLogins.ts';

export type RowStep = 'use' | 'manage' | 'password';

interface LoginRowProps extends Team {
  login: Login;
  place: number;
  isNew: boolean;
  step: RowStep;
  onStep: (step: RowStep) => void;
  changes: LoginChanges;
}

export function LoginRow({ login, place, isNew, step, ...rest }: LoginRowProps) {
  const { onStep, changes } = rest;

  async function remove() {
    if (await changes.remove(login.id)) onStep('use');
  }

  return (
    <AccessRow
      data-login={login.id}
      place={place}
      isNew={isNew}
      className="grid-cols-[28px_minmax(0,1fr)_36px] broad:grid-cols-[28px_minmax(110px,1fr)_auto_132px_36px]"
    >
      <span className="grid place-items-center text-dim">
        <SiteLogo name={login.name} />
      </span>
      <div className="min-w-0">
        <b title={login.site} className="block truncate text-control font-strong">
          {login.name}
        </b>
        <small title={login.user} className="block truncate text-note text-dim">
          {login.user}
        </small>
      </div>
      {step === 'use' && <LoginUse login={login} {...rest} />}
      {step === 'manage' && (
        <RowActions>
          <Button onClick={() => onStep('use')}>Keep it</Button>
          <Button onClick={() => onStep('password')}>New password</Button>
          <Button look="danger" aria-label={`Remove the login for ${login.name}`} onClick={remove}>
            Remove
          </Button>
        </RowActions>
      )}
      {step === 'password' && (
        <NewPassword
          name={login.name}
          onSave={pass => changes.replacePassword(login.id, pass)}
          onClose={() => onStep('use')}
        />
      )}
    </AccessRow>
  );
}

function LoginUse({ login, onStep, changes, ...team }: Omit<LoginRowProps, 'place' | 'isNew' | 'step'>) {
  const { id, name, ask, bots } = login;
  const words = ask ? 'Asks you first' : 'Signs in by itself';
  return (
    <>
      <BotAccess
        label={`Who may use the login for ${name}`}
        thing={`the ${name} login`}
        allowed={bots}
        onChange={allowed => changes.allow(id, allowed)}
        {...team}
      />
      <button
        type="button"
        aria-pressed={ask}
        aria-label={`${words}. Change it for ${name}`}
        onClick={() => changes.askFirst(id, !ask)}
        className="col-[2/-1] -ms-8 min-h-40 justify-self-start rounded-button px-8 text-action leading-20 text-muted hover:text-brightest broad:col-auto broad:ms-0 broad:justify-self-auto"
      >
        <span key={words} className="inline-block animate-word-in">
          {words}
        </span>
      </button>
      <button
        type="button"
        aria-label={`More for ${name}`}
        onClick={() => onStep('manage')}
        className="col-3 row-1 grid size-36 place-items-center rounded-field text-more hover:text-brightest broad:col-auto broad:row-auto"
      >
        <Icon name="more" className="size-18" />
      </button>
    </>
  );
}
