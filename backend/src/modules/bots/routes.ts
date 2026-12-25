import type { IncomingMessage } from 'node:http';
import { Accounts } from '../accounts/index.ts';
import * as BotComputer from '../computers/index.ts';
import * as Config from '../../config/config.ts';
import { OK } from '../../lib/reply.ts';
import { log } from '../../lib/rpc.ts';
import { HandOff } from '../approvals/index.ts';
import * as Engine from '../engine/index.ts';
import * as Handover from '../engine/handover.ts';
import * as Control from './control/index.ts';
import { botOf, everyBot, leadId } from './repository.ts';
import { changeBot, setDefaultModel, setMostComputers, settingsOf } from './settings.ts';
import type { BotInput } from './settings.ts';
import type { CapChange } from './types.ts';

interface Posted<Input> {
  input: Input;
}
interface ComputerAsked {
  path: string;
  query: URLSearchParams;
  req: IncomingMessage;
}

export async function computerOf({ path, query, req }: ComputerAsked) {
  log(new Date().toISOString(), 'BOX', path);
  const id = query.get('id') || '';
  const status = id ? await BotComputer.status(id, path.endsWith('/ensureForeverBox')) : null;
  if (!status) return null;
  const handoff = HandOff.current(id);
  return { agentId: id, ...status, ...(handoff ? { handoff } : {}) };
}

export const open = {
  '/brok/bots': async () => ({
    box: BotComputer.budget(),
    defaultModel: Config.get().botModel || '',
    main: leadId(),
    accounts: await Accounts.choices(),
    pausedAll: Control.pausedAll(),
    caps: Control.caps(),
    bots: everyBot().map(settingsOf),
  }),
};

export const posts = {
  '/brok/bots/set': async ({ input }: Posted<BotInput>) => {
    if (input.boxMax !== undefined) setMostComputers(input.boxMax);
    else if (input.defaultModel !== undefined) setDefaultModel(input.defaultModel);
    else await changeBot(input);
    return OK;
  },
  '/brok/bots/pause-all': ({ input }: Posted<{ paused?: boolean }>) => ({
    text: input.paused ? Control.pause() : Control.resume(),
  }),
  '/brok/bots/caps': ({ input }: Posted<CapChange>) => {
    Control.setCaps(input);
    return OK;
  },
  '/brok/box-build': () => BotComputer.buildImage(),
  '/brok/fresh': ({ input }: Posted<{ id: string }>) => ({ started: Engine.startHandover(input.id) }),
  '/brok/fresh/undo': ({ input }: Posted<{ id: string }>) => {
    const agent = botOf(input.id);
    return { ok: !!agent && !Engine.runningIds().includes(input.id) && Handover.undo(agent) };
  },
};
