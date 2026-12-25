import type { Agent } from '../../../types/data.ts';
import * as Routines from '../../routines/index.ts';
import * as Skills from '../../skills/index.ts';
import { leadId, saveBots } from '../repository.ts';
import { calm } from '../sharing/tidy.ts';
import type { NewBot, NewRoom, PlannedBot, TeamPlan, TeamSource } from '../types.ts';
import { readSkillFile } from './frontMatter.ts';
import { preview } from './preview.ts';

type CreateBot = (fields: NewBot) => Agent;
type CreateRoom = (fields: NewRoom) => Agent;
type Skill = TeamSource['skill'];
type BotIds = Record<string, string | undefined>;

const SHAPES = ['pebble', 'cloud', 'teardrop'];
let createBot: CreateBot | null = null;
let createRoom: CreateRoom | null = null;

export const wire = (makeBot: CreateBot, makeRoom: CreateRoom) => {
  createBot = makeBot;
  createRoom = makeRoom;
};

function addBot(planned: PlannedBot, place: number) {
  const bot = createBot!({
    name: planned.name,
    purpose: calm(planned.purpose),
    title: calm(planned.purpose),
    description: calm(planned.instructions),
    avatarColor: planned.colour,
    avatarShape: SHAPES[place % SHAPES.length],
    origin: 'import',
  });
  bot.privateLogins = true;
  bot.access = 'ask';
  if (planned.model) bot.model = planned.model;
  return bot;
}
async function addSkills(botId: string, names: string[], skill: Skill) {
  for (const name of names) {
    const text = await skill(name);
    if (!text) continue;
    const { description, content } = readSkillFile(text);
    Skills.save(botId, { name, description: calm(description), content: calm(content) });
  }
}
async function addBots({ bots }: TeamPlan, skill: Skill) {
  const ids: BotIds = {};
  const names: string[] = [];
  const lead = leadId();
  for (const planned of bots) {
    if (planned.skip) {
      ids[planned.key] = lead;
      continue;
    }
    const bot = addBot(planned, names.length);
    ids[planned.key] = bot.id;
    names.push(bot.name);
    await addSkills(bot.id, planned.skills, skill);
  }
  return { ids, names };
}

const addRooms = ({ rooms }: TeamPlan, ids: BotIds) =>
  rooms.flatMap(({ name, description, members }) => {
    const memberAgentIds = members.flatMap(key => ids[key] || []);
    if (!memberAgentIds.length) return [];
    createRoom!({ name, description: calm(description), memberAgentIds });
    return [name];
  });

function addPaused(botId: string | undefined, { name, prompt, schedule }: TeamPlan['routines'][0]) {
  if (!botId || !prompt) return [];
  try {
    const routine = Routines.create(botId, { name, prompt: calm(prompt), schedule });
    Routines.update(routine.id, { isEnabled: false });
    return [name];
  } catch {
    return [];
  }
}

export async function install(source: unknown) {
  const { plan, skill } = await preview(source);
  const { ids, names } = await addBots(plan, skill);
  const rooms = addRooms(plan, ids);
  const routines = plan.routines.flatMap(routine => addPaused(ids[routine.agent!], routine));
  saveBots();
  return {
    team: plan.name,
    bots: names,
    skipped: plan.bots.filter(({ skip }) => skip).map(({ name, skip }) => `${name} (${skip})`),
    rooms,
    routines,
    apps: plan.apps,
  };
}
