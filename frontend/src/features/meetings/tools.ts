import { createContext, useContext } from 'react';
import type { PicturedBot } from '@/components/BotFace.tsx';
import type { LiveKeeper } from './liveKeeper.ts';

export type NamedBot = PicturedBot & { id: string; name: string };

export interface MeetingTools {
  bots: NamedBot[];
  mainBot: string;
  keeper: LiveKeeper;
  chooseBot: (anchor: Element, onChosen: (botId: string) => void) => void;
  onOpenBot: (botId: string) => void;
  onOpenSettings: (page: string) => void;
  onNotice: (message: string) => void;
}

export const ToolsContext = createContext<MeetingTools | null>(null);

export function useTools() {
  const tools = useContext(ToolsContext);
  if (!tools) throw new Error('Meetings are drawn outside their page');
  return tools;
}
