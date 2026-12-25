import fs from 'node:fs';
import path from 'node:path';
import { downloads, freeName, safeName } from '../../../lib/downloads.ts';
import type { Condition } from '../../routines/types.ts';
import * as Skills from '../../skills/index.ts';
import type { ShareChoice } from '../types.ts';
import { cleanerFor, findPrivate } from './findPrivate.ts';
import { sharedBot, sharedRoutines } from './sharedTexts.ts';

type Clean = (text: unknown) => string;

const shareCondition = (when: Condition | undefined, clean: Clean) =>
  when?.about ? { when: { about: when.about.map(clean), ...(when.file ? { file: true } : {}) } } : {};

export async function shareFile(choice: ShareChoice) {
  const bot = sharedBot(choice.id);
  const { found } = await findPrivate(bot);
  const clean = cleanerFor(found, Array.isArray(choice.keep) ? choice.keep : []);
  const skills = choice.skills === false ? [] : Skills.list(bot.id);
  const routines = choice.routines === false ? [] : sharedRoutines(bot);
  return {
    brokbot: 1,
    name: clean(bot.name),
    purpose: clean(bot.purpose || bot.title || ''),
    instructions: clean(bot.description || ''),
    shape: choice.shape || bot.avatarShape || '',
    color: choice.color || bot.faceColor || bot.avatarColor || '',
    skills: skills.map(({ name, description, body }) => ({
      name: clean(name),
      description: clean(description),
      content: clean(body.trim()),
    })),
    routines: routines.map(({ name, prompt, schedule, when }) => ({
      name: clean(name),
      prompt: clean(prompt),
      schedule: schedule.replace(/^@email\s.*$/, '@email'),
      ...shareCondition(when, clean),
    })),
  };
}

export async function saveFile(choice: ShareChoice) {
  const file = await shareFile(choice);
  const saved = freeName(downloads(), safeName(file.name), 'brokbot');
  fs.writeFileSync(saved, JSON.stringify(file, null, 1));
  return { path: saved, name: path.basename(saved) };
}
