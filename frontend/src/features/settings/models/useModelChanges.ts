import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  chosenBrainSchema,
  chosenRoutinesSchema,
  planOutSchema,
  type BrainWish,
  type Models,
  type PlanOut,
} from '@shared/models.ts';
import { callBrok } from '@/lib/api.ts';
import { doneSchema, wordsOf } from '@/lib/saving.ts';
import { wait } from '@/lib/wait.ts';
import { MODELS } from '../useModels.ts';

export const ROUTINES = 'routines';
const FADE_MS = 130;

interface ModelChangesOptions {
  onSaid: (message: string) => void;
  onModelChanged: (botId: string) => void;
}

export function useModelChanges({ onSaid, onModelChanged }: ModelChangesOptions) {
  const queries = useQueryClient();
  const [changing, setChanging] = useState('');

  const show = (change: (models: Models) => Models) =>
    queries.setQueryData<Models>(MODELS, models => models && change(models));
  const reload = () => queries.invalidateQueries({ queryKey: MODELS });
  const showProblem = (problem: unknown) => onSaid(wordsOf(problem));

  async function sendChoice(target: string, brain: BrainWish | null) {
    if (target === ROUTINES) {
      const { routines } = await callBrok('model-routines', { brain }, chosenRoutinesSchema);
      return (models: Models) => ({ ...models, routines });
    }
    const chosen = await callBrok('model-choose', { agentId: target, brain }, chosenBrainSchema);
    onModelChanged(target);
    return (models: Models) => ({
      ...models,
      bots: models.bots.map(bot => (bot.id === target ? { ...bot, brain: chosen.brain } : bot)),
    });
  }

  return {
    changing,
    async choose(target: string, brain: BrainWish | null) {
      setChanging(target);
      const change = await sendChoice(target, brain).catch(showProblem);
      await wait(FADE_MS);
      if (change) show(change);
      setChanging('');
    },
    chooseDefault(defaultModel: string) {
      show(models => ({ ...models, defaultModel }));
      callBrok('model-default', { model: defaultModel }, doneSchema).catch(showProblem).finally(reload);
    },
    choosePlanOut(how: PlanOut['how']) {
      callBrok('plan-out', { how }, planOutSchema)
        .then(planOut => show(models => ({ ...models, planOut })))
        .catch(showProblem);
    },
    runOnKey(isOn: boolean) {
      callBrok('agent-mode', { mode: isOn ? 'api' : 'claude' }, doneSchema)
        .catch(showProblem)
        .finally(reload);
    },
    download(id: string) {
      callBrok('ollama-get', { id }, doneSchema).catch(showProblem).finally(reload);
    },
    stopDownload() {
      callBrok('ollama-stop', {}, doneSchema).catch(showProblem).finally(reload);
    },
    async connectServer(url: string, key: string | undefined) {
      try {
        await callBrok('server-connect', { url, key }, doneSchema);
        return true;
      } catch (problem) {
        showProblem(problem);
        return false;
      } finally {
        void reload();
      }
    },
  };
}
export type ModelChanges = ReturnType<typeof useModelChanges>;
