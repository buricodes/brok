import type { ServerResponse } from 'node:http';
import { messageOf, writeLog } from '../lib/log.ts';
import { openDiskSettings } from '../lib/openSettings.ts';
import { answerJson, answerNothing } from '../lib/http.ts';
import { canReadMessages, messageStats, recentChats } from './chats.ts';

const USUAL_HOURS = 14;
const MOST_HOURS = 168;

export function serveMessages({ searchParams }: URL, _request: unknown, response: ServerResponse) {
  if (!canReadMessages()) {
    openDiskSettings();
    return answerNothing(response, 403);
  }
  try {
    const hours = Math.min(MOST_HOURS, Math.max(1, Number(searchParams.get('hours')) || USUAL_HOURS));
    answerJson(response, searchParams.has('stats') ? messageStats() : recentChats(hours));
  } catch (error) {
    writeLog(`messages failed: ${messageOf(error)}`);
    answerNothing(response, 500);
  }
}
