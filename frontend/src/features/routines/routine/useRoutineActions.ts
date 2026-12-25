import type { Routine } from '@shared/routines.ts';
import { callBrok } from '@/lib/api.ts';
import { doneSchema } from '@/lib/saving.ts';
import { desk } from '../Desk.ts';
import type { PageTools } from '../tools.ts';
import type { RoutinesPageData } from '../useRoutinesData.ts';

const BROWSER_WAIT_MS = 90_000;

type HoldMove = 'now' | 'skip' | 'back' | 'signed';

export function useRoutineActions({ reload }: RoutinesPageData, tools: PageTools) {
  async function send(action: string, input: object) {
    await callBrok(action, input, doneSchema);
    await reload();
  }
  async function start(id: string, action: string, input: object) {
    desk.change({ starting: id });
    try {
      await send(action, input);
    } finally {
      desk.change({ starting: '' });
    }
  }
  const move = (id: string, what: HoldMove) => ({ id, do: what });

  return {
    run: ({ automationId: id }: Routine) => start(id, 'routine-run', { id }),
    tryNow: ({ automationId: id }: Routine) => start(id, 'routine-hold', move(id, 'now')),
    pause: ({ automationId: id, enabled }: Routine) => send('routine-toggle', { id, on: !enabled }),
    leave: ({ automationId: id }: Routine) => send('routine-hold', move(id, 'skip')),
    trySooner: ({ automationId: id }: Routine) => send('routine-hold', move(id, 'back')),
    signedIn: ({ automationId: id }: Routine) => send('routine-hold', move(id, 'signed')),
    async signIn({ automationId: id, agentId, look }: Routine) {
      desk.change({ signingIn: id });
      setTimeout(() => desk.state.signingIn === id && desk.change({ signingIn: '' }), BROWSER_WAIT_MS);
      try {
        await callBrok('app-connect', { id: look.hold?.app, bots: [agentId] }, doneSchema);
      } catch (problem) {
        desk.change({ signingIn: '' });
        throw problem;
      }
    },
    connectEmail(address = '') {
      tools.onSay(address ? `Connect my email ${address} again` : 'Connect my email', tools.mainBot);
    },
  };
}
export type RoutineActions = ReturnType<typeof useRoutineActions>;
