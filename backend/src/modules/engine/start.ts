import { Tricks } from '../approvals/index.ts';
import * as Config from '../../config/config.ts';
import { Control } from '../bots/index.ts';
import * as Checks from '../checks/index.ts';
import { Later } from '../models/index.ts';
import * as Usage from '../usage/usage.ts';
import { quickJson } from './judge.ts';
import { running, runningIds } from './running.ts';
import { reflectWhenDue } from './turns/reflecting.ts';
import { runFresh, sendUserMessage } from './turns/sending.ts';
import { interrupt, stopForPause } from './turns/stopping.ts';
import * as WaitingTurns from './turns/waitingTurns.ts';

const REFLECT_CHECK_MS = 6 * 60 * 60_000;

Control.wire(stopForPause);
setInterval(reflectWhenDue, REFLECT_CHECK_MS).unref();
Usage.backfill();
Tricks.wire((agentId, text) => running.get(agentId)?.note?.(text));
Later.use({ sendUserMessage, runningIds });
Checks.use({
  runFresh,
  sendUserMessage,
  interrupt,
  runningIds,
  runningChat: agentId => running.get(agentId)?.tid || '',
  dropWaiting: WaitingTurns.dropChat,
  quickJson,
  isFull: () => running.size >= Config.maxParallel(),
});
