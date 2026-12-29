import { inBackend } from '../lib/backendFolder.ts';
import { pathToFileURL } from 'node:url';
import { keepFoldersPrivate } from '../lib/platform/onlyMine.ts';
import { handlerCount, PORT } from '../lib/rpc.ts';
import './calls/index.ts';
import * as Daily from '../modules/inbox/daily/index.ts';
import * as Meetings from '../modules/meetings/index.ts';
import * as Updates from '../modules/updates/index.ts';
import { connectModules } from './connect.ts';
import { useOldApp } from './requests.ts';
import type { OldApp } from './requests.ts';
import { server } from './server.ts';

const OLD_APP = pathToFileURL(inBackend('compat/index.mjs')).href;

async function loadOldApp(): Promise<OldApp | null> {
  try {
    return (await import(OLD_APP)).install();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ERR_MODULE_NOT_FOUND') console.error(error);
    return null;
  }
}

export async function start() {
  keepFoldersPrivate();
  connectModules();
  Updates.start();
  Daily.start();
  Meetings.recover();
  useOldApp(await loadOldApp());
  server.listen(PORT, '127.0.0.1', () =>
    console.log(`brok-backend on :${PORT} (${handlerCount()} handlers)`),
  );
}
