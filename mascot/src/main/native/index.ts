import { createRequire } from 'node:module';
import { inAppFolder } from '../lib/appFolder.ts';
import { messageOf, writeLog } from '../lib/log.ts';
import { createAsk, createAskLater } from './ask.ts';
import type { KeyHelper, MacHelper } from './types.ts';

const load = createRequire(__filename);

function loadHelper<Helper>(name: string): Helper | null {
  try {
    return load(inAppFolder(`${name}.node`));
  } catch (error) {
    writeLog(`${name} load failed: ${messageOf(error)}`);
    return null;
  }
}

const missing: MacHelper = {
  call() {
    throw new Error('The Mac helper is missing.');
  },
  callAsync: async () => {
    throw new Error('The Mac helper is missing.');
  },
};

export const keyHelper = loadHelper<KeyHelper>('keytap');
export const macHelper = loadHelper<MacHelper>('brokkit');
export const askMac = createAsk(macHelper ?? missing);
export const askMacLater = createAskLater(macHelper ?? missing);

export type * from './types.ts';
