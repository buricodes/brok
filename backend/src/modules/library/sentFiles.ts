import path from 'node:path';
import * as Files from '../../lib/files.ts';
import { db } from '../../lib/store.ts';
import type { StoredFilm } from '../film/types.ts';
import type { SentFile } from './types.ts';

type Sender = Omit<SentFile, 'file'>;

interface Sent {
  senders: Map<string, Sender>;
  files: SentFile[];
}

export function sentInChats(): Sent {
  const senders = new Map<string, Sender>();
  const files: SentFile[] = [];
  for (const [botId, rows] of Object.entries(db.transcripts || {})) {
    if (!db.agents[botId]) continue;
    for (const { body } of rows) {
      const message = body.message;
      const sender = { bot: botId, at: body.timestampMs };
      if (message?.type === 'film-card') {
        const { file } = message.film as StoredFilm;
        if (file) senders.set(path.basename(file), sender);
      }
      if (body.kind !== 'send-message' || message?.type !== 'attachment' || !message.name) continue;
      const name = message.name as string;
      senders.set(name, sender);
      const token = /\/files\/sent-([0-9a-f]{16})\//.exec((message.url as string) || '')?.[1];
      if (token) files.push({ file: path.join(Files.UPLOADS, 'sent', token, name), ...sender });
    }
  }
  return { senders, files };
}
