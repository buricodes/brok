import { Tricks } from '../../approvals/index.ts';
import * as Routines from '../../routines/index.ts';
import type { Condition } from '../../routines/types.ts';
import type { BotFile, BotRoutine, BotSkill } from '../types.ts';
import { COLOURS, SHAPES } from './looks.ts';
import { calm, clip, oneLine } from './tidy.ts';

type Wished = Partial<Record<string, unknown>>;

const MOST_LETTERS = 2_000_000;
const MOST_SKILLS = 60;
const MOST_ROUTINES = 40;
const MOST_TRICKS_SHOWN = 5;
const INSTRUCTIONS_LENGTH = 8000;
const SKILL_LENGTH = 100_000;

function readJson(text: unknown): Wished {
  if (typeof text !== 'string' || text.length > MOST_LETTERS)
    throw new Error('This file is too big for a Bot file.');
  let file: Wished | null;
  try {
    file = JSON.parse(text.replace(/^\ufeff/, ''));
  } catch {
    throw new Error('Brok cannot read this file. Ask your friend to save it again.');
  }
  if (!file || file.brokbot === undefined) throw new Error('This is not a Bot file.');
  if (file.brokbot !== 1) throw new Error('This Bot file was made with a newer Brok. Update Brok first.');
  return file;
}

const listIn = (given: unknown): Wished[] =>
  Array.isArray(given) ? given.filter(item => item && typeof item === 'object') : [];
const oneOf = (list: string[], given: unknown, otherwise: string) =>
  list.find(known => known === given) ?? otherwise;

const readSkills = (given: unknown): BotSkill[] =>
  listIn(given)
    .slice(0, MOST_SKILLS)
    .map(({ name, description, content }) => ({
      name: oneLine(name, 60),
      description: calm(oneLine(description, 400)),
      content: calm(clip(content, SKILL_LENGTH)),
    }))
    .filter(({ name, content }) => name && content);

const readRoutines = (given: unknown): BotRoutine[] =>
  listIn(given)
    .slice(0, MOST_ROUTINES)
    .map(({ name, prompt, schedule, when }) => ({
      name: oneLine(name, 80),
      prompt: calm(clip(prompt, INSTRUCTIONS_LENGTH)),
      schedule: oneLine(schedule, 60),
      when: when && typeof when === 'object' ? (when as Condition) : undefined,
    }))
    .filter(({ name, prompt, schedule }) => name && prompt && Routines.valid(schedule));

function tricksIn({ instructions, skills, routines }: BotFile) {
  const texts = [
    { where: 'its instructions', text: instructions },
    ...skills.map(({ name, content }) => ({ where: `“${name}”`, text: content })),
    ...routines.map(({ name, prompt }) => ({ where: `the routine “${name}”`, text: prompt })),
  ];
  return texts
    .flatMap(({ where, text }) => {
      const trick = Tricks.spot(text);
      return trick ? [{ where, before: trick.before, hit: trick.hit, after: trick.after }] : [];
    })
    .slice(0, MOST_TRICKS_SHOWN);
}

export function readFile(text: unknown): BotFile {
  const given = readJson(text);
  const name = oneLine(given.name, 40);
  if (!name) throw new Error('This Bot file has no name in it.');
  const file: BotFile = {
    name,
    purpose: oneLine(given.purpose, 120),
    instructions: calm(clip(given.instructions, INSTRUCTIONS_LENGTH)),
    shape: oneOf(SHAPES, given.shape, 'pebble'),
    color: oneOf(COLOURS, given.color, 'blue'),
    skills: readSkills(given.skills),
    routines: readRoutines(given.routines),
  };
  file.odd = tricksIn(file);
  return file;
}
