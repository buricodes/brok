import { useState } from 'react';
import { Button } from '@/components/Button.tsx';
import { wordsOf } from '@/lib/saving.ts';
import { LabelledInput } from '../access/LabelledInput.tsx';
import { GoogleSteps } from './GoogleSteps.tsx';

interface GoogleKeyProps {
  onSave: (id: string, secret: string) => Promise<unknown>;
}

export const KEY_FIELDS =
  'mt-8 grid grid-cols-[minmax(0,1fr)] items-end gap-12 broad:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto]';

export const WhyGoogleKey = () => (
  <>
    <h3 className="text-body font-semibold">Once, before the first file</h3>
    <p className="mt-2 text-pretty text-dim">
      Google wants every copy of Brok to have its own key. It is free and takes about five minutes.
    </p>
  </>
);

export function GoogleKey({ onSave }: GoogleKeyProps) {
  const [id, setId] = useState('');
  const [secret, setSecret] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState('');

  async function save() {
    setProblem('');
    setIsBusy(true);
    try {
      await onSave(id, secret);
      setId('');
      setSecret('');
    } catch (reason) {
      setProblem(wordsOf(reason));
    }
    setIsBusy(false);
  }

  return (
    <section className="mt-20 max-w-600">
      <WhyGoogleKey />
      <GoogleSteps />
      <div className={KEY_FIELDS}>
        <LabelledInput
          label="Client ID"
          placeholder="1234-abc.apps.googleusercontent.com"
          value={id}
          onChange={event => setId(event.target.value)}
        />
        <LabelledInput
          label="Client secret"
          type="password"
          placeholder="GOCSPX-"
          value={secret}
          onChange={event => setSecret(event.target.value)}
        />
        <div className="grid justify-self-start">
          <Button look="primary" size="field" disabled={isBusy} onClick={save}>
            Save
          </Button>
        </div>
      </div>
      {problem && (
        <p role="alert" className="mt-10 text-pretty text-problem">
          {problem}
        </p>
      )}
    </section>
  );
}
