import { createContext, use } from 'react';
import type { PicturedBot } from '@/components/BotFace.tsx';
import { wordsOf } from '@/lib/saving.ts';

export interface RoutineBot extends PicturedBot {
  room?: unknown;
}

export interface OutsideActions {
  onSay: (text: string, agentId: string) => void;
  onOpenChat: (agentId: string) => void;
  onTakeOver: (agentId: string) => void;
  onOpenApps: () => void;
  onNote: (note: string) => void;
}

export interface Team {
  bots: RoutineBot[];
  mainBot: string;
}

export interface PageTools extends OutsideActions, Team {
  botOf: (id: string) => RoutineBot;
  attempt: (action: () => unknown) => Promise<boolean>;
}

const ToolsContext = createContext<PageTools | null>(null);
export const PageToolsProvider = ToolsContext.Provider;

export function usePageTools() {
  const tools = use(ToolsContext);
  if (!tools) throw new Error('The Routines page is missing its tools');
  return tools;
}

export function makeTools(team: Team, actions: OutsideActions): PageTools {
  const members = team.bots.filter(bot => !bot.room);
  return {
    ...actions,
    bots: members,
    mainBot: team.mainBot,
    botOf: id => team.bots.find(bot => bot.id === id) ?? { id, name: 'Bot', color: '', shape: '' },
    async attempt(action) {
      try {
        await action();
        return true;
      } catch (problem) {
        actions.onNote(wordsOf(problem));
        return false;
      }
    },
  };
}
