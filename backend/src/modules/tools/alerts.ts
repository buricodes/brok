import * as Platform from '../../lib/platform.ts';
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

export const notify = (title: unknown, message: unknown) => Platform.notify(title, message);
