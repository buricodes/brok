import { z } from 'zod';
import { postToBrok } from './api.ts';

const answerSchema = z.looseObject({ code: z.unknown().optional() });

export async function sendToBot(agentId: string, text: string) {
  const now = Date.now();
  const message = { agentId, text, messageId: `m_${now}`, sentAtMs: now };
  try {
    return !(await postToBrok('/rpc/BotService/SendUserMessage', message, answerSchema)).code;
  } catch {
    return false;
  }
}
