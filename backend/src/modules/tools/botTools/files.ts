import { sendFile as send } from '../sendFile.ts';
import type { BotTool, FileToSend } from '../types.ts';
import { text } from '../../../lib/toolInput.ts';

export const sendFile: BotTool = {
  name: 'send_file',
  description:
    'Send the user a file from this computer (an image, PDF, document, export...). It appears in the chat and in your Library.',
  inputSchema: {
    type: 'object',
    required: ['path'],
    properties: { path: text('Absolute path of the file'), caption: text('Optional short caption') },
  },
  run: (agentId: string, file: FileToSend) => send(agentId, file),
};
