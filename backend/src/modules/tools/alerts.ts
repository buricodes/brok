import { Attention } from '../approvals/index.ts';
import type { AlertExtra } from './types.ts';

export const pushAlert = (
  botId: string,
  botName: string,
  title: unknown,
  message: unknown,
  extra?: AlertExtra,
) =>
  Attention.pushAlert({
    botId,
    botName,
    title: String(title || ''),
    message: String(message || ''),
    ...(extra || {}),
  });
export const recentAlerts = Attention.recentAlerts;
