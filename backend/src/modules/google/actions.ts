import * as Platform from '../../lib/platform.ts';
import { dropClient, setClient } from './account/client.ts';
import { cancelPicking, reopenPicker } from './account/signIn.ts';
import { forgetSignIn } from './account/tokens.ts';
import { MODES } from './access.ts';
import { reply } from './changes/reply.ts';
import { linkOf } from './kinds.ts';
import { clearFault, startPicking } from './picking.ts';
import {
  allFiles,
  clearSignedOut,
  fileWith,
  onlyBots,
  removeFile,
  saveAndTell,
  tellWindow,
} from './repository.ts';
import { state } from './state.ts';
import type { FileMode } from './types.ts';

interface FileAction {
  id?: unknown;
}

export const OPS = {
  gfiles: () => state(),
  'gfiles-client': (given: { id?: unknown; secret?: unknown }) => {
    setClient(given);
    return state();
  },
  'gfiles-unclient': () => {
    cancelPicking();
    dropClient();
    return state();
  },
  'gfiles-pick': async () => {
    startPicking();
    return state();
  },
  'gfiles-reopen': () => {
    reopenPicker();
    return state();
  },
  'gfiles-cancel': () => {
    cancelPicking();
    clearFault();
    tellWindow();
    return state();
  },
  'gfiles-bots': ({ id, bots }: FileAction & { bots?: string[] }) => {
    fileWith(String(id)).bots = onlyBots(bots);
    saveAndTell();
    return state();
  },
  'gfiles-mode': ({ id, mode }: FileAction & { mode: FileMode }) => {
    if (!MODES[mode]) throw new Error('Choose one of the three.');
    fileWith(String(id)).mode = mode;
    saveAndTell();
    return state();
  },
  'gfiles-remove': ({ id }: FileAction) => {
    removeFile(fileWith(String(id)).id);
    saveAndTell();
    return state();
  },
  'gfiles-open': ({ id }: FileAction) => {
    Platform.open(linkOf(fileWith(String(id))));
    return { ok: true };
  },
  'gfiles-out': async (given: { email?: unknown }) => {
    const email = String(given.email);
    await forgetSignIn(email);
    for (const file of allFiles()) if (file.account === email) removeFile(file.id);
    clearSignedOut(email);
    saveAndTell();
    return state();
  },
  'gfile-reply': reply,
};
