import { call, handle } from '../../lib/rpc.ts';
import type { Handler } from '../../lib/rpc.ts';

const SERVICE = 'BotService/';

export interface ForBot {
  agentId: string;
}

export const onCall = <Request = object>(name: string, answer: Handler<Request>) =>
  handle(SERVICE + name, answer);
export const callService = (name: string, request: object) => call(SERVICE + name, request);
