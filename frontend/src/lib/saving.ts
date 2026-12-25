import { z } from 'zod';

export const doneSchema = z.looseObject({});

export const wordsOf = (problem: unknown) => (problem instanceof Error ? problem.message : String(problem));

export async function savedOrTyped(
  typed: string,
  save: () => Promise<string>,
  onProblem: (message: string) => void,
) {
  try {
    return await save();
  } catch (problem) {
    onProblem(wordsOf(problem));
    return typed;
  }
}
