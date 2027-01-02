import * as Skills from '../../skills/index.ts';
import type { NewSkill } from '../../skills/types.ts';
import type { BotTool } from '../types.ts';
import { text } from '../../../lib/toolInput.ts';

export const saveSkill: BotTool = {
  name: 'save_skill',
  description:
    'Save (or update) a reusable skill: step-by-step know-how for a task you will repeat, e.g. how the user likes their weekly report made. It becomes a Claude Code skill you can use in future chats. Ask the user first ("Want me to remember how to do this?") unless they asked for it.',
  inputSchema: {
    type: 'object',
    required: ['name', 'description', 'content'],
    properties: {
      name: text('Short name'),
      description: text('One line: when to use this skill'),
      content: text('Markdown instructions'),
    },
  },
  run: (agentId: string, skill: NewSkill) => `Saved skill ${Skills.save(agentId, skill).name}.`,
};
