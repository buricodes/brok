import { useState } from 'react';
import { callBrok } from '@/lib/api.ts';
import { useChatTools } from '../chatTools.ts';
import { doneSchema, wordsOf } from '@/lib/saving.ts';
import { FailureButton } from './FailureButton.tsx';

export function RetryButton({ botId, isMain }: { botId: string; isMain: boolean }) {
  const { note } = useChatTools();
  const [isTrying, setIsTrying] = useState(false);
  async function retry() {
    setIsTrying(true);
    try {
      await callBrok('retry', { agentId: botId }, doneSchema);
    } catch (problem) {
      setIsTrying(false);
      note(wordsOf(problem));
    }
  }
  return (
    <FailureButton isMain={isMain} disabled={isTrying} onClick={retry}>
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="failure-again-motion -ml-2 size-14 flex-none group-hover/failure:group-enabled/failure:rotate-60 group-disabled/failure:animate-failure-trying"
      >
        <path d="M20 11a8 8 0 1 0-2.3 6.3" />
        <path d="M20 4.5V11h-6.5" />
      </svg>
      <span>{isTrying ? 'Trying again…' : 'Try again'}</span>
    </FailureButton>
  );
}
