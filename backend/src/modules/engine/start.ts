import { Tricks } from '../approvals/index.ts';
import { Control } from '../bots/index.ts';
import { Later } from '../models/index.ts';
import * as Usage from '../usage/usage.ts';
import { running, runningIds } from './running.ts';
import { reflectWhenDue } from './turns/reflecting.ts';
import { sendUserMessage } from './turns/sending.ts';
import { stopForPause } from './turns/stopping.ts';

const REFLECT_CHECK_MS = 6 * 60 * 60_000;

Control.wire(stopForPause);
setInterval(reflectWhenDue, REFLECT_CHECK_MS).unref();
Usage.backfill();
Tricks.wire((agentId, text) => running.get(agentId)?.note?.(text));
Later.use({ sendUserMessage, runningIds });
