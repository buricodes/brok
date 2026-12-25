import { callBrok } from '@/lib/api.ts';
import { doneSchema, wordsOf } from '@/lib/saving.ts';
import type { Desk } from '../desk/Desk.ts';

export async function sendFirstAsk(desk: Desk, message: string) {
  const { mainBot, interview, onSaid } = desk.outside;
  const isInterview = message === interview.title;
  desk.hold({ message });
  try {
    await callBrok('send', { agentId: mainBot, text: isInterview ? interview.words : message }, doneSchema);
  } catch (problem) {
    return onSaid(wordsOf(problem));
  }
  if (isInterview) {
    desk.hold({ wantsInterview: false });
    void callBrok('welcome-met', {}, doneSchema).catch(() => null);
  }
  desk.hold({ isSent: true });
  desk.enter();
}
