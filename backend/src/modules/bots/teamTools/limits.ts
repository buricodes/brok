import type { BotTool } from '../../tools/index.ts';
import * as Control from '../control/index.ts';
import { botOf, findBot, isLead } from '../repository.ts';
import type { Cap, CapChange } from '../types.ts';
import { ONLY_LEAD } from './shared.ts';
import { text } from '../../../lib/toolInput.ts';

type Asked = CapChange & { bot?: string };

const dollars = (limit: number) => (limit ? `$${limit}` : 'none');
const usedSoFar = ({ day, month }: Cap) => `sed today $${day.toFixed(2)}, this month $${month.toFixed(2)}.`;

function overview() {
  const { day, month, spent, bots } = Control.caps();
  const own = Object.entries(bots).flatMap(([id, cap]) => {
    const bot = botOf(id);
    if (!bot) return [];
    return `${bot.name}: daily ${dollars(cap.day)}, monthly ${dollars(cap.month)}; u${usedSoFar(Control.botSpent(id))}`;
  });
  const paused = Control.pausedIds().map(id => botOf(id)!.name);
  return [
    `All Bots: daily limit ${dollars(day)}, monthly limit ${dollars(month)}. U${usedSoFar(spent)}`,
    ...own,
    ...(Control.pausedAll() ? ['Every Bot is paused.'] : []),
    ...(paused.length ? [`Paused: ${paused.join(', ')}.`] : []),
  ].join('\n');
}

function limits(agentId: string, asked: Asked) {
  const isChange = asked.day !== undefined || asked.month !== undefined;
  if (isChange && !isLead(agentId)) return ONLY_LEAD;
  const bot = asked.bot ? findBot(asked.bot) : null;
  if (asked.bot && !bot) return `No Bot called ${asked.bot}.`;
  if (isChange && bot) Control.setBotCap(bot.id, asked);
  if (isChange && !bot) Control.setCaps(asked);
  return overview();
}

export const usageLimits: BotTool = {
  name: 'usage_limits',
  description:
    "See or set spending limits in US dollars of compute. With no arguments it shows the limits and what has been used today and this month. Give day and/or month to set the limit for all Bots, or a bot to set that Bot's own limit. 0 removes a limit. When a limit is reached the Bots stop until the next day or month, Brok keeps answering. Only Brok can set limits; do it when the user asks.",
  inputSchema: {
    type: 'object',
    properties: {
      bot: text('Optional Bot name or id'),
      day: { type: 'number', description: 'Daily limit in USD, 0 for none' },
      month: { type: 'number', description: 'Monthly limit in USD, 0 for none' },
    },
  },
  run: limits,
};
