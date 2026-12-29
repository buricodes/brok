import { startHandover as handOver } from './turns/handingOver.ts';
import { ENGINE } from './turns/turn.ts';
import './start.ts';

export { noteRoutine, tellQuietly } from './carryOver.ts';
export { isTidying, runningIds } from './running.ts';
export { canHandOver } from './turns/handingOver.ts';
export { kickstart, runFresh, sendUserMessage } from './turns/sending.ts';
export { interrupt, liveReading, stopStep } from './turns/stopping.ts';

export const MODELS = ['opus', 'sonnet', 'haiku'];
export const ACCESS = ['ask', 'auto', 'full'];
export const startHandover = (agentId: string) => handOver(agentId, ENGINE);
