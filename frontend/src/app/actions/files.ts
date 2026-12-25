import { z } from 'zod';
import { callBrok } from '@/lib/api.ts';
import { macBridge } from '@/lib/macBridge.ts';
import { pickFiles } from '@/lib/pickFiles.ts';
import { doneSchema } from '@/lib/saving.ts';
import { chatStore } from '../state/chatStore.ts';
import { messageBox } from '../state/messageBox.ts';
import { attempt } from '../state/note.ts';

const grabbedSchema = z.looseObject({ path: z.string().nullish() });

export const reveal = (path: string, open: boolean) =>
  callBrok('reveal', { path, agentId: chatStore.state.botId, open }, doneSchema);

export const addFiles = () =>
  void attempt(async () => {
    const files = await pickFiles({ multiple: true });
    if (files.length) await messageBox.addFiles(files);
  });

export const canPickFolders = () => !!macBridge();
export const addFolders = () =>
  void attempt(async () => {
    const folders = await macBridge()?.pickFolders();
    if (folders?.length) await messageBox.addFolders(folders);
  });

export const showArea = () =>
  void attempt(async () => {
    const { path } = await callBrok('grab', {}, grabbedSchema);
    if (path) messageBox.addFile({ path, name: 'Part of the screen' });
  });
