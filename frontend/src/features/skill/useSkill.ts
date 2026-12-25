import { useState } from 'react';
import { skillUsedSchema } from '@shared/skillStory.ts';
import { callBrok } from '@/lib/api.ts';
import { doneSchema, wordsOf } from '@/lib/saving.ts';

export interface SkillPlace {
  agentId: string;
  id: string;
}

export function useSkill(skill: SkillPlace, lastVersion: number, onProblem: (problem: string) => void) {
  const [chosen, setChosen] = useState(lastVersion);
  const [undoKey, setUndoKey] = useState(0);
  const [isBusy, setIsBusy] = useState(false);
  const place = { agentId: skill.agentId, id: skill.id };

  async function change(work: () => Promise<number>) {
    setIsBusy(true);
    try {
      setUndoKey(await work());
    } catch (problem) {
      onProblem(wordsOf(problem));
    }
    setIsBusy(false);
  }
  return {
    chosen,
    isBusy,
    canUndo: !!undoKey,
    choose(version: number) {
      setChosen(version);
      setUndoKey(0);
    },
    openFile: () =>
      void callBrok('skill-open', place, doneSchema).catch((problem: unknown) => onProblem(wordsOf(problem))),
    use: (key: number) =>
      void change(async () => (await callBrok('skill-use', { ...place, key }, skillUsedSchema)).undo),
    undo: () =>
      void change(async () => {
        await callBrok('skill-use', { ...place, key: undoKey, undo: true }, doneSchema);
        return 0;
      }),
  };
}
