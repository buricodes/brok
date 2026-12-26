import type { BotTool } from '../types.ts';
import { approve, askForm, askUser, makeSecret, requestSecret } from './asking.ts';
import {
  connectEmail,
  disconnectEmail,
  draftEmail,
  emailAccounts,
  openEmail,
  readEmail,
  saveEmailFiles,
  showBills,
  showRealSpam,
} from './email.ts';
import { sendFile } from './files.ts';
import { notifyUser, readInbox } from './inbox.ts';
import { changeOwnLook } from './look.ts';
import { generateImage, generateVideo } from './media.ts';
import { evolveSelf, forget, listMemories, remember } from './memory.ts';
import { whatsNew } from './news.ts';
import { reactToMessage } from './reactions.ts';
import { createRoutine, deleteRoutine, listRoutines, runProblem, updateRoutine } from './routines.ts';
import { requestTakeover, seeScreen } from './screens.ts';
import { saveSkill } from './skills.ts';
import { changeTask, listTasks } from './tasks.ts';
import { createBot, listBots, messageBot, updateBot } from './team.ts';
import { draftMessage, readMessages } from './textMessages.ts';

export const OWN_TOOLS: BotTool[] = [
  approve,
  askUser,
  askForm,
  reactToMessage,
  draftMessage,
  saveSkill,
  sendFile,
  changeTask,
  listTasks,
  readMessages,
  connectEmail,
  emailAccounts,
  disconnectEmail,
  readEmail,
  openEmail,
  draftEmail,
  saveEmailFiles,
  showBills,
  showRealSpam,
  requestTakeover,
  seeScreen,
  generateImage,
  generateVideo,
  requestSecret,
  makeSecret,
  createRoutine,
  runProblem,
  listRoutines,
  updateRoutine,
  deleteRoutine,
  remember,
  forget,
  evolveSelf,
  changeOwnLook,
  whatsNew,
  listMemories,
  notifyUser,
  readInbox,
  listBots,
  createBot,
  updateBot,
  messageBot,
];
