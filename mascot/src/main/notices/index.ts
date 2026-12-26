import type { IncomingMessage, ServerResponse } from 'node:http';
import { Notification } from 'electron';
import { z } from 'zod';
import { answerJson, readJson } from '../lib/http.ts';
import { writeLog } from '../lib/log.ts';
import { asText, readAs } from '../lib/read.ts';
import { openMain, showInWindow } from '../window/index.ts';

const MOST_KEPT = 50;

const noticeSchema = z.object({ title: asText, message: asText, botId: asText, botName: asText });
export type Notice = z.output<typeof noticeSchema>;

const kept = new Set<Notification>();

function keep(notification: Notification) {
  kept.add(notification);
  const [oldest] = kept;
  if (oldest && kept.size > MOST_KEPT) kept.delete(oldest);
}

function openFrom(botId: string) {
  if (botId) showInWindow({ bot: botId });
  else openMain();
}

export function showNotice({ title, message, botId, botName }: Notice) {
  const subtitle = botName === title ? '' : botName;
  const notification = new Notification({ title, subtitle, body: message });
  notification.on('click', () => {
    kept.delete(notification);
    openFrom(botId);
  });
  notification.on('failed', (_event, problem) => writeLog(`notice not shown: ${problem}`));
  keep(notification);
  notification.show();
}

export async function serveNotice(_url: URL, request: IncomingMessage, response: ServerResponse) {
  showNotice(readAs(noticeSchema, await readJson(request)));
  answerJson(response, { ok: true });
}
