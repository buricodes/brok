import type { AppAsk } from '@shared/askCards.ts';
import { whoMayUse } from '@/lib/team.ts';
import type { ChatAround } from '../../chat.ts';

export function teamWithoutRooms({ team, mainBot }: ChatAround) {
  return team
    .filter(mate => !mate.isRoom)
    .sort((a, b) => Number(b.id === mainBot) - Number(a.id === mainBot));
}

const appNameOf = ({ app }: AppAsk) => app?.name || 'an app';

export function titleOf(ask: AppAsk, botName: string) {
  const app = appNameOf(ask);
  switch (ask.status) {
    case 'wait':
      return `Waiting for ${app}`;
    case 'in':
      return `${app} is connected`;
    case 'no':
      return `${botName} carries on without ${app}`;
    case 'gone':
      return `${botName} asked for ${app}`;
    default:
      return `Let ${botName} use ${app}?`;
  }
}

export function noteOf(ask: AppAsk, around: ChatAround) {
  switch (ask.status) {
    case 'wait':
      return `Finish in your browser. ${around.bot.name} carries on by itself.`;
    case 'in':
      return `${whoMayUse(teamWithoutRooms(around), ask.bots)} may use it.`;
    case 'no':
      return '';
    case 'gone':
      return 'No longer needed.';
    default:
      return ask.why;
  }
}
