import { memo } from 'react';
import { appAskSchema } from '@shared/askCards.ts';
import { callBrok } from '@/lib/api.ts';
import { doneSchema } from '@/lib/saving.ts';
import type { CardProps } from '../Card.tsx';
import { useAnswer } from '../useAnswer.ts';
import { useSmoothHeight } from '../useSmoothHeight.ts';
import { AppChoice } from './AppChoice.tsx';
import { AppQuestion } from './AppQuestion.tsx';
import { useAppChoice } from './useAppChoice.ts';

export type AppReply = { act: string; app?: string; bots?: string[] };

export const AppCard = memo(function AppCard({ row, around }: CardProps) {
  const card = useSmoothHeight();
  const { answer } = useAnswer();
  const { data: ask } = appAskSchema.safeParse(row.b.message?.ask);
  const choices = useAppChoice(row.id, ask?.options ?? []);
  if (!ask) return null;
  const reply = (given: AppReply) =>
    void answer(given.act, () => callBrok('app-reply', { id: row.id, ...given }, doneSchema));
  if (ask.status === 'choose')
    return <AppChoice ref={card} question={ask.question} choices={choices} onReply={reply} />;
  return <AppQuestion ref={card} ask={ask} around={around} onReply={reply} />;
});
