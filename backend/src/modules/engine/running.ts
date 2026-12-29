import * as BotComputer from '../computers/index.ts';
import type { Job } from './types.ts';

export const running = new Map<string, Job>();
export const runningIds = () => [...running.keys()];
export const isTidying = (agentId: string) => !!running.get(agentId)?.isTidying;
BotComputer.setBusy(runningIds);
