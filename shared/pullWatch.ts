import { z } from 'zod';

export interface CodeLine {
  kind: 'same' | 'old' | 'new';
  number: number;
  text: string;
}
export interface PullRemark {
  id: string;
  who: string;
  picture?: string;
  isYou?: boolean;
  at: number;
  text: string;
}
export type PullStage = 'waiting' | 'ready' | 'merging' | 'merged' | 'closed';
export interface PullWatch {
  id: string;
  link: string;
  repo: string;
  number: number;
  title: string;
  head: string;
  file: string;
  lines: CodeLine[];
  remarks: PullRemark[];
  fileCount: number;
  stage: PullStage;
  note: string;
  endedAt?: number;
  fault?: string;
  hasNoAccount?: boolean;
  toldHead?: string;
  hasNewCode?: boolean;
}

const codeLineSchema = z.object({
  kind: z.enum(['same', 'old', 'new']),
  number: z.number(),
  text: z.string(),
});
const pullFileSchema = z.object({ path: z.string(), lines: z.array(codeLineSchema), more: z.number() });
export const pullFilesSchema = z.object({
  files: z.array(pullFileSchema),
  left: z.number(),
  head: z.string(),
});
export type PullFiles = z.infer<typeof pullFilesSchema>;
export type PullFile = z.infer<typeof pullFileSchema>;

export const pullCardSchema = z.object({ agentId: z.string(), id: z.string() });
export const pullMergeSchema = pullCardSchema.extend({ head: z.string() });
