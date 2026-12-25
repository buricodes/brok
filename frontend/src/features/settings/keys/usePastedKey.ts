import { useState } from 'react';
import type { KeyService } from '@shared/keys.ts';
import { wordsOf } from '@/lib/saving.ts';
import { useKeptState } from '@/lib/useKeptState.ts';
import { wait } from '@/lib/wait.ts';
import { serviceOfKey } from './services.ts';
import type { KeyChanges } from './useKeys.ts';

const SHOW_SAVED_MS = 900;
const SHOW_ADDED_MS = 2000;
const LEAST_LENGTH = 6;

export type Saving = 'not-yet' | 'checking' | 'saved';

interface PastedKeyOptions {
  services: KeyService[];
  changes: KeyChanges;
  onSaid: (message: string) => void;
}

export function usePastedKey({ services, changes, onSaid }: PastedKeyOptions) {
  const [key, setKey] = useState('');
  const [wanted, setWanted] = useState('');
  const [saving, setSaving] = useState<Saving>('not-yet');
  const [added, setAdded] = useKeptState('keys.added', '');
  const id = serviceOfKey(key) ?? wanted;

  function change(next: string) {
    setKey(next);
    if (!next) setWanted('');
  }

  async function save() {
    if (saving !== 'not-yet') return;
    setSaving('checking');
    try {
      const { id: addedTo } = await changes.add(key, wanted);
      setSaving('saved');
      await wait(SHOW_SAVED_MS);
      setSaving('not-yet');
      change('');
      setAdded(addedTo);
      changes.reload();
      await wait(SHOW_ADDED_MS);
      setAdded('');
    } catch (problem) {
      setSaving('not-yet');
      onSaid(wordsOf(problem));
    }
  }

  return {
    key,
    saving,
    added,
    change,
    save,
    isLongEnough: key.trim().length >= LEAST_LENGTH,
    service: services.find(service => service.id === id),
    wantedName: services.find(service => service.id === wanted)?.name,
    want(service: string) {
      setWanted(service);
      setKey('');
    },
  };
}
export type PastedKey = ReturnType<typeof usePastedKey>;
