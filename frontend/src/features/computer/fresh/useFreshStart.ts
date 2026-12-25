import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { freshPlanSchema, type FreshPlan, type FreshStep } from '@shared/botComputer.ts';
import { callBrok } from '@/lib/api.ts';
import { doneSchema, wordsOf } from '@/lib/saving.ts';
import { wait } from '@/lib/wait.ts';
import { takePicture } from './takePicture.ts';

const SETTLE_MS = 1200;

export interface ComputerNews {
  isWorking?: boolean;
  step?: FreshStep;
}
export type ListenToComputer = (tell: (news: ComputerNews) => void) => () => void;

interface FreshStartOptions {
  agentId: string;
  isWorking: boolean;
  listen: ListenToComputer;
  onProblem: (problem: string) => void;
}

export function useFreshStart({ agentId, listen, onProblem, ...start }: FreshStartOptions) {
  const [isWorking, setIsWorking] = useState(start.isWorking);
  const [plan, setPlan] = useState<FreshPlan>();
  const [step, setStep] = useState<FreshStep | ''>('');
  const [problem, setProblem] = useState('');
  const [isAlone, setIsAlone] = useState(false);
  const [pictures, setPictures] = useState({ before: '', after: '' });
  const isHere = useRef(true);

  const hear = useEffectEvent((news: ComputerNews) => {
    if (news.step) setStep(news.step);
    if (news.isWorking === undefined) return;
    setIsWorking(news.isWorking);
    if (plan?.can !== false) setProblem('');
  });
  useEffect(() => listen(news => hear(news)), [listen]);

  useEffect(() => {
    isHere.current = true;
    async function look() {
      const found = await callBrok('box-plan', { agentId }, freshPlanSchema);
      if (!isHere.current) return;
      setPlan(found);
      if (!found.can) setProblem(found.why ?? '');
      if (found.step) setStep(found.step);
      if (!found.on || found.step) return;
      const before = await takePicture(agentId);
      if (isHere.current && before) setPictures(shown => ({ ...shown, before }));
    }
    look().catch((failure: unknown) => isHere.current && setProblem(wordsOf(failure)));
    return () => void (isHere.current = false);
  }, [agentId]);

  async function startFresh() {
    setProblem('');
    setStep('close');
    try {
      await callBrok('box-renew', { agentId, alone: isAlone }, doneSchema);
    } catch (failure) {
      if (!isHere.current) return onProblem(wordsOf(failure));
      setStep('');
      setPictures(shown => ({ ...shown, before: '' }));
      setProblem(wordsOf(failure));
      return;
    }
    if (!isHere.current) return;
    setStep('done');
    await wait(SETTLE_MS);
    const after = await takePicture(agentId);
    if (isHere.current && after) setPictures(shown => ({ ...shown, after }));
  }
  return {
    ...{ isWorking, plan, step, problem, isAlone, pictures },
    startFresh: () => void startFresh(),
    toggleAlone: () => setIsAlone(!isAlone),
    stopJob: () =>
      callBrok('interrupt', { agentId }, doneSchema).then(
        () => undefined,
        (failure: unknown) => onProblem(wordsOf(failure)),
      ),
  };
}
export type FreshStart = ReturnType<typeof useFreshStart>;
