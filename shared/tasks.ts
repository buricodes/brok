import { z } from 'zod';

export const taskStateSchema = z.enum(['next', 'work', 'need', 'held', 'open', 'done']);
export type TaskState = z.infer<typeof taskStateSchema>;

const wordsSchema = z
  .string()
  .nullish()
  .transform(words => words ?? '');

const answerSchema = z.object({
  t: wordsSchema,
  d: z.string().nullish(),
  act: z.enum(['approve', 'widget', 'chat', 'computer', 'carry']),
  v: z.union([z.string(), z.number()]).optional(),
  main: z.boolean().optional(),
});
export type TaskAnswer = z.infer<typeof answerSchema>;

const planStepSchema = z.object({
  t: z.string(),
  s: z.enum(['done', 'now', 'next']),
  v: z.string().optional(),
  at: z.number().optional(),
});
const trailStepSchema = z.object({
  w: z.string(),
  n: z.number(),
  s: z.string().optional(),
  at: z.number().optional(),
});
const saidSchema = z.object({ t: z.string(), at: z.number(), me: z.boolean().optional() });

export const taskSchema = z.object({
  id: z.string(),
  agentId: z.string(),
  name: wordsSchema,
  brief: wordsSchema,
  state: taskStateSchema,
  live: z.boolean().optional(),
  ask: wordsSchema,
  askKind: z.string(),
  pid: z.string().optional(),
  opts: z.array(answerSchema),
  plan: z.array(planStepSchema),
  trail: z.array(trailStepSchema),
  log: z.array(saidSchema),
  files: z.array(z.object({ path: z.string(), name: z.string() })),
  step: z.object({ verb: z.string(), rest: z.string(), kind: z.string() }),
  startedAt: z.number().optional(),
  doneAt: z.number().optional(),
  result: z.string(),
  ticked: z.boolean().optional(),
  from: z.string(),
  picking: z.boolean().optional(),
  order: z.number().optional(),
  after: z.string(),
});
export type Task = z.infer<typeof taskSchema>;

const comingUpSchema = z.object({ id: z.string(), name: wordsSchema, agentId: z.string(), at: z.number() });
export type ComingUp = z.infer<typeof comingUpSchema>;

export const boardSchema = z.object({
  tasks: z.array(taskSchema),
  soon: z.array(comingUpSchema),
  needs: z.number(),
});
export type Board = z.infer<typeof boardSchema>;

export const handedOverSchema = z.object({ id: z.string() });
export const movedSchema = z.object({ text: z.string().optional(), undo: z.boolean().optional() });
export type Move = 'first' | 'carry' | 'hold' | 'finish' | 'undo' | 'reopen' | 'remove' | 'tell';
