import * as Config from '../../../config/config.ts';
import * as Platform from '../../../lib/platform.ts';
import { db } from '../../../lib/store.ts';
import type { Agent } from '../../../types/data.ts';
import * as AboutYou from '../../aboutYou/index.ts';
import * as Apps from '../../apps/index.ts';
import { Rules, Secrets } from '../../approvals/index.ts';
import { Background } from '../../bots/index.ts';
import * as Folders from '../../folders/index.ts';
import * as GoogleFiles from '../../google/index.ts';
import * as Inbox from '../../inbox/index.ts';
import * as MacControl from '../../mac/index.ts';
import * as Memory from '../../memory/index.ts';
import type { Resolved } from '../../models/types.ts';
import * as Posted from '../../posted/index.ts';
import * as Reactions from '../../reactions/index.ts';
import { TalkVoice } from '../../voice/index.ts';
import * as Notes from '../../welcome/index.ts';
import * as Handover from '../handover.ts';
import { computerPrompt } from './computer.ts';
import {
  BROK_TOOLS,
  CHARACTER,
  CHROME_PROMPT,
  LEADS_THE_TEAM,
  NEVER_SILENT,
  NO_MAC_YET,
  REACHABLE,
  SAFETY,
  SAVE_WHAT_LASTS,
  SMALL_TALK,
  TOOLS_AND_STYLE,
  USES_THE_MAC,
} from './texts.ts';

type Brain = Resolved | null;

const together = (parts: unknown[]) => parts.filter(Boolean).join('\n\n');

const whoItIs = (agent: Agent) =>
  `You are ${agent.name}, a personal Bot in the user's Brok app on their ${process.platform === 'darwin' ? 'Mac' : 'Linux computer'}. ${agent.purpose ? 'Your purpose: ' + agent.purpose + '.' : ''}`;
const whichModel = (brain: Brain) =>
  brain?.name
    ? `The model you run on is ${brain.name} ${brain.where || ''}`.trim() +
      '. If the user asks which model or AI you are, say exactly that. Never guess another name or version, and never claim abilities you have not checked.'
    : '';

const HOW_TO_WORK = [TOOLS_AND_STYLE, BROK_TOOLS, REACHABLE, NEVER_SILENT, SAVE_WHAT_LASTS, CHARACTER];

function secretNames({ id }: Agent) {
  const names = id ? Secrets.names(id) : [];
  return names.length ? 'Secrets you already have as env vars: ' + names.join(', ') : '';
}
function leadNotes({ id }: Agent) {
  if (id !== db.settings.mainAgentId) return [];
  const usual = [LEADS_THE_TEAM, TalkVoice.promptNote()];
  if (!Platform.MAC) return usual;
  return [...usual, MacControl.able() ? USES_THE_MAC : NO_MAC_YET];
}
function rememberedFacts() {
  const facts = Memory.confirmed().map(({ text }) => '- ' + text);
  return facts.length ? 'Things you remember about the user:\n' + facts.join('\n') : '';
}
const ownRules = ({ reachRules }: Agent) =>
  reachRules
    ? `The user's own rules for messages you start yourself (notify_user, routine reports, scheduled finds; not replies to them). Follow them over your own judgement:\n${reachRules}`
    : '';
const notesFor = ({ id }: Agent) =>
  id ? [Rules.promptNote(id), Apps.promptNote(id), GoogleFiles.promptNote(id), Folders.promptNote(id)] : [];

export const systemPrompt = (agent: Agent, fresh = false, brain: Brain = null) =>
  together([
    whoItIs(agent),
    whichModel(brain),
    brain?.via === 'local' && SMALL_TALK,
    agent.description && `Instructions from the user: ${agent.description}`,
    SAFETY,
    ...HOW_TO_WORK,
    `Current local time: ${new Date().toString()}.`,
    secretNames(agent),
    ...leadNotes(agent),
    agent.persona && 'Who you have become so far (keep this alive and build on it):\n' + agent.persona,
    !fresh && Handover.systemNote(agent),
    rememberedFacts(),
    AboutYou.promptNote(agent),
    Inbox.feedbackNote(agent.id),
    Reactions.promptNote(agent),
    ownRules(agent),
    Posted.promptNote(agent),
    ...notesFor(agent),
    Notes.promptNote(),
    Background.promptNote(agent),
  ]);

export const claudePrompt = (agent: Agent, fresh: boolean, brain: Resolved, hasComputer: boolean) =>
  together([
    systemPrompt(agent, fresh, brain),
    hasComputer && computerPrompt(agent.id),
    Config.get().useChrome && CHROME_PROMPT,
  ]);
