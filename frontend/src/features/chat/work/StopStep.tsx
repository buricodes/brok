import { useState } from 'react';
import { callBrok } from '@/lib/api.ts';
import { useChatTools } from '../chatTools.ts';
import { doneSchema, wordsOf } from '@/lib/saving.ts';
import { StepIcon } from './StepIcon.tsx';

export function StopStep({ botId, className }: { botId: string; className: string }) {
  const { note } = useChatTools();
  const [isStopping, setIsStopping] = useState(false);
  async function stop() {
    setIsStopping(true);
    try {
      await callBrok('stop-step', { agentId: botId }, doneSchema);
    } catch (problem) {
      setIsStopping(false);
      note(wordsOf(problem));
    }
  }
  return (
    <button type="button" disabled={isStopping} onClick={stop} className={className}>
      <StepIcon name="stop" size={10} />
      Stop step
    </button>
  );
}
