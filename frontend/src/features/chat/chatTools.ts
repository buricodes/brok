import { createContext, useContext } from 'react';
import type { ChatTools } from './chat.ts';

const nothing = () => {};
const notDone = () => Promise.resolve(false);

export const NO_TOOLS: ChatTools = {
  note: nothing,
  quote: nothing,
  showLarge: nothing,
  changePosting: nothing,
  ask: nothing,
  toggleReading: nothing,
  reply: nothing,
  react: nothing,
  showEarlier: nothing,
  stopStep: notDone,
  stopJob: nothing,
  answerRequests: notDone,
  endHandOff: nothing,
  openComputer: nothing,
  startFresh: nothing,
  showRow: nothing,
  chooseModel: nothing,
  openPage: nothing,
  openFile: nothing,
};

const ToolsContext = createContext<ChatTools>(NO_TOOLS);

export const ChatToolsProvider = ToolsContext.Provider;
export const useChatTools = () => useContext(ToolsContext);
