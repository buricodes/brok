import { mascotPost } from './notchLink.ts';
import * as Platform from './platform.ts';

const LONGEST_TITLE = 120;
const LONGEST_MESSAGE = 400;
const ANSWER_MS = 3000;

interface Notice {
  title: unknown;
  message: unknown;
  botId?: string;
  botName?: string;
}

const isThroughBrok = () => Platform.MAC && !process.env.BROK_OPENED;

export async function notify({ title, message, botId, botName }: Notice) {
  if (!isThroughBrok()) return Platform.notify(title, message);
  const notice = {
    title: String(title).slice(0, LONGEST_TITLE),
    message: String(message).slice(0, LONGEST_MESSAGE),
    botId,
    botName,
  };
  try {
    await mascotPost('/notice', notice, { timeoutMs: ANSWER_MS });
  } catch {
    Platform.notify(title, message);
  }
}
