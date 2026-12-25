import fs from 'node:fs';
import * as Files from '../../lib/files.ts';
import * as Platform from '../../lib/platform.ts';
import * as Transcript from '../../lib/transcript.ts';
import type { FileToSend } from './types.ts';

const PICTURE = /\.(png|jpe?g|gif|webp|heic|tiff?)$/i;

export function sendFile(agentId: string, { path: file, caption }: FileToSend) {
  if (!fs.existsSync(file)) throw new Error('No such file: ' + file);
  const { width, height } = (PICTURE.test(file) && Platform.imageSize(file)) || {};
  const name = file.split('/').pop();
  Transcript.append(agentId, {
    kind: 'send-message',
    message: {
      type: 'attachment',
      url: width ? Files.inlineImage(file) : Files.keepSent(file),
      name,
      alt: caption || name,
      ...(width ? { width, height } : {}),
    },
  });
  if (caption) Transcript.append(agentId, { kind: 'message', role: 'assistant', content: caption });
  return `Sent ${name} to the user.`;
}
