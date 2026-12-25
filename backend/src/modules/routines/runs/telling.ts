import { Attention } from '../../approvals/index.ts';
import * as Inbox from '../../inbox/index.ts';
import { nameOfBot } from '../repository.ts';
import type { Routine } from '../types.ts';

interface News {
  key: string;
  title: string;
  message: string;
  short: string;
}

function tellUser({ id, agentId }: Routine, { key, title, message, short }: News) {
  Inbox.add({
    botId: agentId,
    section: 'heads',
    level: 'attention',
    title,
    message,
    key: `${key}:${id}`,
  });
  Attention.pushAlert({
    botId: agentId,
    botName: nameOfBot(agentId, 'A Bot'),
    title,
    message: short,
    kind: 'info',
    level: 'attention',
  });
}

export const tellPaused = (routine: Routine, message: string) =>
  tellUser(routine, {
    key: 'routine-paused',
    title: `Paused “${routine.name}”`,
    message,
    short: 'It kept failing, so it is paused for now.',
  });

export function tellSignIn(routine: Routine) {
  const { site, what } = routine.hold!;
  const bot = nameOfBot(routine.agentId, 'A Bot');
  tellUser(routine, {
    key: 'routine-signin',
    title: `Sign in to ${site || 'a website'}`,
    message: `${bot} could not finish “${routine.name}”: ${what} Open Routines to sign in, then it carries on.`,
    short: `“${routine.name}” waits until you do.`,
  });
}

export function tellDone({ id, agentId, name }: Routine, said?: string) {
  const lines = String(said || 'Finished.').split('\n');
  Inbox.add({
    botId: agentId,
    section: 'done',
    title: name,
    message: lines.find(line => line.trim()) || 'Finished.',
    key: `routine:${id}`,
  });
}
