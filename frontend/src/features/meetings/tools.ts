import { createContext, useContext } from 'react';
import type { LiveKeeper } from './liveKeeper.ts';

export interface NamedBot {
  id: string;
  name: string;
}

export interface MeetingTools {
  bots: NamedBot[];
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
