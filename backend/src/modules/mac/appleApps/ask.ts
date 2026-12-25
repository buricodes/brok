import { mascotPost } from '../../../lib/notchLink.ts';

const ANSWER_MS = 90_000;
const DENIED = {
  calendar:
    'Calendar access is needed. Ask the user to allow "Brok" in the Calendars prompt, or in System Settings > Privacy & Security > Calendars (the pane has been opened for them), then try again.',
  reminders:
    'Reminders access is needed. Ask the user to allow "Brok" in the Reminders prompt, or in System Settings > Privacy & Security > Reminders (the pane has been opened for them), then try again.',
  contacts:
    'Contacts access is needed. Ask the user to allow "Brok" in the Contacts prompt, or in System Settings > Privacy & Security > Contacts (the pane has been opened for them), then try again.',
  notes:
    'Brok needs permission to use Notes. Ask the user to allow "Brok" to control Notes in System Settings > Privacy & Security > Automation (the pane has been opened for them), then try again.',
};

export async function askApple<Answer>(
  op: string,
  args: object = {},
  app: keyof typeof DENIED = 'calendar',
): Promise<Answer> {
  const response = await mascotPost('/pim', { op, args }, { forbidden: DENIED[app], timeoutMs: ANSWER_MS });
  const answer = await response.json();
  if (answer?.error) throw new Error(answer.error);
  return answer;
}
