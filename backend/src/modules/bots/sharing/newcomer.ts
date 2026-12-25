import { call } from '../../../lib/rpc.ts';
import * as Transcript from '../../../lib/transcript.ts';
import type { Agent } from '../../../types/data.ts';
import * as Routines from '../../routines/index.ts';
import * as Skills from '../../skills/index.ts';
import { botOf, isNameTaken, saveBots } from '../repository.ts';
import type { BotFile, BotRoutine, BotSkill } from '../types.ts';

type NewcomerFile = Omit<BotFile, 'routines' | 'skills'> & {
  id?: string;
  first?: string;
  skills?: BotSkill[];
  routines?: BotRoutine[];
};

const CHANGED = 2;
const LONG_NAME = 36;

export function freeBotName(wanted: string) {
  const short = wanted.length > LONG_NAME ? wanted.slice(0, LONG_NAME).replace(/\s+\S*$/, '') : wanted;
  let name = wanted;
  for (let number = 2; isNameTaken(name); number++) name = `${short} ${number}`;
  return name;
}

function hire(file: NewcomerFile, origin: string): Agent {
  const { agent } = call('BotService/CreateAgent', {
    name: freeBotName(file.name),
    purpose: file.purpose,
    title: file.purpose,
    description: file.instructions,
    avatarShape: file.shape,
    avatarColor: file.color,
    origin,
    introductionSuppressed: true,
  }) as { agent: { id: string } };
  return botOf(agent.id)!;
}
function giveSkills(botId: string, skills: BotSkill[] = []) {
  const used = new Set<string>();
  for (const { name, description, content } of skills) {
    const base = Skills.slug(name);
    let free = base;
    for (let number = 2; used.has(free); number++) free = `${base}-${number}`;
    used.add(free);
    Skills.save(botId, { name: free, description, content });
  }
}
function giveRoutines(botId: string, routines: BotRoutine[] = []) {
  for (const { name, prompt, schedule, when } of routines)
    try {
      const routine = Routines.create(botId, { name, prompt, schedule, when });
      Routines.update(routine.id, { isEnabled: false });
    } catch {}
}

export function makeNewcomer(file: NewcomerFile, origin: 'import' | 'ready'): Agent {
  const bot = hire(file, origin);
  bot.faceColor = file.color;
  if (origin === 'import') {
    bot.privateLogins = true;
    bot.access = 'ask';
  }
  giveSkills(bot.id, file.skills);
  giveRoutines(bot.id, file.routines);
  bot.freshFrom = origin === 'ready' ? file.id : 'file';
  if (file.first) bot.firstJob = file.first;
  saveBots();
  Transcript.emitRoster(bot.id, CHANGED);
  return bot;
}
