import { z } from 'zod';

export interface EditDetail {
  old?: string;
  new?: string;
  more?: number;
}

export interface StepDetail {
  cmd?: string;
  file?: string;
  url?: string;
  app?: string;
  act?: string;
  query?: string;
  edit?: EditDetail;
}

export const liveReadingSchema = z.object({
  running: z.boolean().default(false),
  lastActAt: z.number().optional(),
  cpu: z.number().default(0),
  netBps: z.number().default(0),
  commands: z.array(z.unknown()).default([]),
});
export type LiveReading = z.infer<typeof liveReadingSchema>;
