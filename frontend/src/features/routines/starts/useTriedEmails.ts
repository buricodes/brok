import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { triedEmailsSchema, type Condition, type TriedEmail } from '@shared/routines.ts';
import { callBrok } from '@/lib/api.ts';
import { wordsOf } from '@/lib/saving.ts';

interface Tried {
  list: TriedEmail[];
  accounts: string[];
  knows: boolean;
  hasNoAccount: boolean;
  isLoading: boolean;
}

const START: Tried = { list: [], accounts: [], knows: false, hasNoAccount: false, isLoading: true };

export function useTriedEmails(
  isOn: boolean,
  first: { when: Condition | null; account: string },
  onFault: (fault: string) => void,
) {
  const [tried, setTried] = useState({ ...START, isLoading: isOn });
  const latest = useRef(0);

  async function check(when: Condition | null, account: string) {
    const turn = ++latest.current;
    const answer = await callBrok('routine-try', { when, account }, triedEmailsSchema).catch(wordsOf);
    if (turn !== latest.current) return;
    if (typeof answer === 'string') {
      onFault(answer);
      return setTried(last => ({ ...last, isLoading: false }));
    }
    onFault('');
    setTried({ ...answer, hasNoAccount: !answer.accounts.length, isLoading: false });
  }

  const begin = useEffectEvent(() => {
    if (isOn) void check(first.when, first.account);
  });
  useEffect(() => void Promise.resolve().then(begin), []);

  return { ...tried, check };
}
