import * as Box from '../../computers/index.ts';
import { IS_TEST } from '../links.ts';

export const computerPort = async (agentId: string): Promise<number | null | undefined> =>
  Number(IS_TEST && process.env.BROK_X_PORT) || (await Box.ensure(agentId))?.cdp;
