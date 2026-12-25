import { useRef, useState, type SubmitEvent } from 'react';
import type { LoginAsk } from '@shared/askCards.ts';
import { SoftButton } from '@/components/SoftButton.tsx';
import { callBrok } from '@/lib/api.ts';
import { doneSchema } from '@/lib/saving.ts';
import { useKeptState } from '@/lib/useKeptState.ts';
import { useChatTools } from '../../chatTools.ts';
import { keepEndInView } from '../../chatPlace.ts';
import { AskButtons } from '../AskCard.tsx';
import { CarefulButton } from '../CarefulButton.tsx';
import { useAnswer } from '../useAnswer.ts';
import { chosenLogin } from './loginWords.ts';
import { OwnLogin } from './OwnLogin.tsx';
import { SavedLogins } from './SavedLogins.tsx';

const NOTHING_TYPED = { user: '', pass: '' };

interface LoginQuestionProps {
  rowId: string;
  ask: LoginAsk;
  botName: string;
}

export function LoginQuestion({ rowId, ask, botName }: LoginQuestionProps) {
  const { note } = useChatTools();
  const { answer } = useAnswer();
  const [picked, setPicked] = useKeptState(`login-${rowId}`, '');
  const [wantsOther, setWantsOther] = useKeptState(`other-login-${rowId}`, false);
  const [typed, setTyped] = useState(NOTHING_TYPED);
  const [isSwapped, setIsSwapped] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const hasSaved = ask.options.length > 0;
  const isOwn = wantsOther || !hasSaved;
  const pick = chosenLogin(ask, picked);

  const reply = (act: string, login = {}) =>
    answer(act, () => callBrok('signin-reply', { id: rowId, act, pick, ...login }, doneSchema));

  function askFor(field: 'user' | 'pass', problem: string) {
    form.current?.querySelector<HTMLInputElement>(`[name=${field}]`)?.focus();
    note(problem);
  }
  async function signIn(act: 'go' | 'always') {
    if (!isOwn) return reply(act);
    if (!typed.user.trim()) return askFor('user', 'Enter the name or email you sign in with.');
    if (!typed.pass) return askFor('pass', 'Enter the password.');
    if (!(await reply(act, typed))) return;
    setTyped(NOTHING_TYPED);
    setWantsOther(false);
  }
  function submit(event: SubmitEvent) {
    event.preventDefault();
    void signIn('go');
  }
  function swap() {
    keepEndInView(() => {
      setTyped(NOTHING_TYPED);
      setWantsOther(!wantsOther);
      setIsSwapped(true);
    });
  }

  return (
    <>
      {isOwn ? (
        <OwnLogin ref={form} typed={typed} startsFocused={isSwapped} onType={setTyped} onSubmit={submit} />
      ) : (
        <SavedLogins logins={ask.options} picked={pick} onPick={setPicked} />
      )}
      <AskButtons>
        <CarefulButton look="primary" onClick={() => signIn('go')}>
          {isOwn ? 'Save and sign in' : 'Sign in for me'}
        </CarefulButton>
        <CarefulButton onClick={() => signIn('always')}>{`Always for ${botName}`}</CarefulButton>
        {hasSaved && (
          <SoftButton look="ghost" onClick={swap}>
            {isOwn ? 'Use a saved login' : 'Another login'}
          </SoftButton>
        )}
        <SoftButton look="ghost" onClick={() => reply('no')}>
          Not now
        </SoftButton>
      </AskButtons>
      <p className="mx-0 mt-12 mb-0 w-fit animate-ask-words text-helper-small text-pretty wrap-anywhere text-dim">
        {`Brok types the password straight into the page and only on ${ask.site}. ${botName} is not given it.`}
      </p>
    </>
  );
}
