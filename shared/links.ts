import { z } from 'zod';

const changedFileSchema = z.object({ path: z.string(), add: z.number(), del: z.number() });

const pullRequestSchema = z.object({
  pr: z.literal(true),
  repo: z.string(),
  number: z.number(),
  title: z.string(),
  state: z.string(),
  add: z.number(),
  del: z.number(),
  count: z.number(),
  files: z.array(changedFileSchema),
  checks: z.object({ ok: z.number(), bad: z.number(), busy: z.number(), failed: z.string() }),
});
export type PullRequest = z.infer<typeof pullRequestSchema>;

const webPageSchema = z.object({
  pr: z.undefined().optional(),
  title: z.string(),
  text: z.string().nullish(),
  host: z.string(),
  pic: z.string().nullish(),
  icon: z.string().nullish(),
});
export type WebPage = z.infer<typeof webPageSchema>;
export type LinkedPage = PullRequest | WebPage;

export const linkedPagesSchema = z.object({
  seen: z.record(z.string(), z.union([pullRequestSchema, webPageSchema]).nullable()),
});
