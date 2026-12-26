import type { BotTool } from '../../tools/index.ts';
import { usageLimits } from './limits.ts';
import { meetingSeat, myMeetings } from './meetings.ts';
import { pauseBot, resumeBot } from './pausing.ts';
import { addMcpServer } from './servers.ts';
import { exportTeam, importTeam } from './sharing.ts';
import { setDictationLanguage, setVoiceSpeed } from './voice.ts';

export const TOOLS: BotTool[] = [
  myMeetings,
  meetingSeat,
  setDictationLanguage,
  setVoiceSpeed,
  pauseBot,
  resumeBot,
  usageLimits,
  exportTeam,
  importTeam,
  addMcpServer,
];
