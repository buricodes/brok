import { now, rid } from '../../../lib/store.ts';
import * as Platform from '../../../lib/platform.ts';
import { Attention } from '../../approvals/index.ts';
import * as Inbox from '../../inbox/index.ts';
import { nameOfBot, saveAndTell } from '../repository.ts';
import type { Routine } from '../types.ts';

const TITLE = 'Reminder';

export function remind({ agentId, runs }: Routine, message: string) {
  const time = now();
  const name = nameOfBot(agentId, 'Brok');
  runs.push({ id: rid('run_'), startedAt: time, finishedAt: time, reason: 'schedule', status: 'ok' });
  Inbox.add({ botId: agentId, section: 'heads', title: TITLE, message, level: 'attention' });
  Platform.notify(TITLE, message);
  Attention.pushAlert({
    botId: agentId,
    botName: name,
    title: TITLE,
    message,
    kind: 'info',
    level: 'attention',
  });
  saveAndTell(agentId);
}
