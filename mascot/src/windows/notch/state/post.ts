import type { z } from 'zod';
import { HOME, postJson } from '@/lib/home.ts';

export const tell = (address: string, body: object = {}, options: RequestInit = {}) =>
  postJson(address, body, options).catch(() => null);

export async function ask<Answer>(
  address: string,
  body: object,
  schema: z.ZodType<Answer>,
  options: RequestInit = {},
) {
  const answer = await postJson(address, body, options);
  return schema.parse(await answer.json());
}
export async function read<Answer>(address: string, schema: z.ZodType<Answer>) {
  const answer = await fetch(`${HOME}${address}`);
  return schema.parse(await answer.json());
}
export const sendToBrok = (agentId: string, text: string) =>
  tell('/rpc/BotService/SendUserMessage', {
    agentId,
    text,
    messageId: `m_${Date.now()}`,
    sentAtMs: Date.now(),
  });
