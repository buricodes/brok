import { z } from 'zod';

const SOON_MS = 60 * 60_000;
const MEMORY = 'memory';

export const workSchema = z.object({
  now: z.number(),
  working: z.array(z.object({ id: z.string() })),
  pending: z.array(z.object({ kind: z.string(), botId: z.string().nullish() })),
  next: z.object({ at: z.number() }).nullish(),
});
export type Work = z.output<typeof workSchema>;

function isBotBusy({ working, pending }: Work) {
  const waiting = new Set(pending.filter(({ kind }) => kind !== MEMORY).map(({ botId }) => botId));
  return working.some(({ id }) => !waiting.has(id));
}

const isRoutineSoon = ({ now, next }: Work) => !!next && next.at - now <= SOON_MS;

export const shouldStayAwake = (work: Work, isOnBattery: boolean) =>
  isBotBusy(work) || (!isOnBattery && isRoutineSoon(work));
