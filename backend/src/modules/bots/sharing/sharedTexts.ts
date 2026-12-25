import fs from 'node:fs';
import path from 'node:path';
import type { Agent } from '../../../types/data.ts';
import * as Routines from '../../routines/index.ts';
import * as Skills from '../../skills/index.ts';
import { botOf, isRoom } from '../repository.ts';
import type { SharedText } from '../types.ts';

export function sharedBot(id: unknown): Agent {
  const bot = botOf(id);
  if (!bot || isRoom(bot.id)) throw new Error('That Bot is not there any more');
  return bot;
}

export const sharedTexts = (bot: Agent): SharedText[] => [
  { where: 'what it is for', text: bot.purpose || bot.title || '' },
  { where: 'its instructions', text: bot.description || '' },
  ...Skills.list(bot.id).map(({ name, description, body }) => ({
    where: `“${name}”`,
    text: `${description}\n${body}`,
  })),
  ...Routines.forAgent(bot.id).map(({ name, prompt }) => ({
    where: `the routine “${name}”`,
    text: `${name}\n${prompt}`,
  })),
];

export const sharedRoutines = (bot: Agent) =>
  Routines.forAgent(bot.id).filter(({ schedule }) => !/^@once/.test(schedule));

export function skillsWithMoreFiles(bot: Agent) {
  const isExtra = (name: string) => name !== 'SKILL.md' && !name.startsWith('.');
  const folders = Skills.list(bot.id).map(({ id }) => path.dirname(Skills.fileOf(bot.id, id)));
  return folders.filter(folder => fs.readdirSync(folder).some(isExtra)).length;
}
