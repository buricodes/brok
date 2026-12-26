import type { ChatTools } from '@/features/chat/index.ts';
import { callBrok } from '@/lib/api.ts';
import { doneSchema } from '@/lib/saving.ts';
import { chatStore } from '../state/chatStore.ts';
import { messageBox } from '../state/messageBox.ts';
import { attempt, note, noteProblem } from '../state/note.ts';
import { readingAloud } from '../state/readAloud.ts';
import { sidePanel } from '../state/sidePanel.ts';
import { team } from '../state/team.ts';
import { ask, showEarlier, startFresh } from './chat.ts';
import { jumpTo } from './jump.ts';
import { openModelChoice } from './menus.tsx';
import { quoteMessage, wordsIn } from './messages.ts';
import { openTakeOver } from './overlays.ts';
import { lookCloser } from './pictures.tsx';
import { openPageBeside } from './places.ts';

const QUOTE_LENGTH = 400;
const ALLOW = 1;
const DENY = 2;

async function isDone(action: string, input: object) {
  try {
    await callBrok(action, input, doneSchema);
    return true;
  } catch (problem) {
    noteProblem(problem);
    return false;
  }
}
const agentId = () => chatStore.state.botId;

export const chatTools: ChatTools = {
  note,
  quote(who, words, longest = QUOTE_LENGTH) {
    messageBox.addQuote(who, words, longest);
    messageBox.focus();
  },
  showLarge: lookCloser,
  changePosting: (botId, change) => team.changeBot(botId, change),
  ask: words => void ask(words),
  toggleReading: rowId => readingAloud.toggle(rowId, wordsIn(rowId)),
  reply: quoteMessage,
  react: (rowId, reaction) => void isDone('react', { agentId: agentId(), rowId, emoji: null, ...reaction }),
  showEarlier: () => void showEarlier(),
  stopStep: () => isDone('stop-step', { agentId: agentId() }),
  stopJob: () => void isDone('interrupt', { agentId: agentId() }),
  answerRequests: ([requestId, ...also], isAllowed) =>
    isDone('approve', { requestId, also, resolution: isAllowed ? ALLOW : DENY }),
  async endHandOff(requestId, isSkipped) {
    const isEnded = await isDone('handoff-end', { agentId: agentId(), requestId, dismiss: isSkipped });
    if (isEnded && sidePanel.openTab === 'computer') sidePanel.close();
  },
  openComputer: () => openTakeOver(),
  startFresh: () => void attempt(() => startFresh()),
  showRow: rowId => void attempt(() => jumpTo({ agentId: chatStore.state.botId, entryId: rowId })),
  chooseModel: openModelChoice,
  openFile: place => sidePanel.openFile(place),
  openPage: pageId => void attempt(() => openPageBeside(pageId)),
};
