import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/Button.tsx';
import { wordsOf } from '@/lib/saving.ts';
import { useKeptState } from '@/lib/useKeptState.ts';
import { LabelledInput } from '../access/LabelledInput.tsx';

const FOCUS_MS = 60;

interface AddLoginProps {
  isOpen: boolean;
  onAdd: (site: string, user: string, pass: string) => Promise<unknown>;
  onDone: () => void;
}

export function AddLogin({ isOpen, onAdd, onDone }: AddLoginProps) {
  const [site, setSite] = useKeptState('logins.site', '');
  const [user, setUser] = useKeptState('logins.user', '');
  const [pass, setPass] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const siteField = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!isOpen) return;
    const timer = setTimeout(() => siteField.current?.focus(), FOCUS_MS);
    return () => {
      clearTimeout(timer);
      setProblem('');
    };
  }, [isOpen]);

  async function save() {
    setProblem('');
    setIsBusy(true);
    try {
      await onAdd(site, user, pass);
      setSite('');
      setUser('');
      setPass('');
      onDone();
    } catch (reason) {
      setProblem(wordsOf(reason));
    }
    setIsBusy(false);
  }

  return (
    <>
      <div className="grid grid-cols-[minmax(0,1fr)] items-end justify-items-stretch gap-12 pt-12 pb-16 broad:grid-cols-[repeat(3,minmax(0,1fr))_auto]">
        <LabelledInput
          ref={siteField}
          label="Website"
          placeholder="example.com"
          autoCapitalize="off"
          value={site}
          onChange={event => setSite(event.target.value)}
        />
        <LabelledInput
          label="Name or email"
          placeholder="you@example.com"
          value={user}
          onChange={event => setUser(event.target.value)}
        />
        <LabelledInput
          label="Password"
          type="password"
          autoComplete="new-password"
          value={pass}
          onChange={event => setPass(event.target.value)}
        />
        <div className="grid justify-self-start">
          <Button look="primary" size="field" disabled={isBusy} onClick={save}>
            {isBusy ? 'Saving…' : 'Save'}
          </Button>
        </div>
      </div>
      {problem && (
        <p role="alert" className="mb-12 text-pretty text-problem">
          {problem}
        </p>
      )}
    </>
  );
}
