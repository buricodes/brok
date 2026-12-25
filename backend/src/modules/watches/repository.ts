import fs from 'node:fs';
import path from 'node:path';
import { db, save } from '../../lib/store.ts';
import * as Platform from '../../lib/platform.ts';
import type { Row } from '../../types/data.ts';
import type { WatchDraft } from './types.ts';

type OldRow = Row & { id?: string };

const PICTURES = path.join(Platform.DATA, 'watch');
const pictureAt = (id: string) => path.join(PICTURES, `${id}.jpg`);

export const watches = () => (db.watches ??= {});
export const drafts = () => (db.watchDrafts ??= {});
export const saveWatches = () => save();

export const hasBot = (id: string) => !!db.agents[id];
export const botName = (id: string) => db.agents[id]?.name || 'Brok';
export const mainBotId = () => db.settings.mainAgentId;

export const rowIdOf = (row: Row) => row.entryId || (row as OldRow).id;
export const rowOf = (draft: WatchDraft) =>
  (db.transcripts[draft.agentId] || []).find(
    row => row.entryId === draft.row || (row as OldRow).id === draft.row,
  );

export function writePicture(id: string, picture: string) {
  fs.mkdirSync(PICTURES, { recursive: true, mode: 0o700 });
  fs.writeFileSync(pictureAt(id), Buffer.from(picture, 'base64'), { mode: 0o600 });
}
export const removePicture = (id: string) => fs.rm(pictureAt(id), { force: true }, () => {});
export const pictureFile = (id?: string | null) =>
  id && /^wd_\w+$/.test(id) && fs.existsSync(pictureAt(id)) ? pictureAt(id) : null;
