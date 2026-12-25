import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { now } from '../../../lib/store.ts';
import type { Agent } from '../../../types/data.ts';
import * as Skills from '../../skills/index.ts';
import { everyId, everyRoom, everyRoutine, findBot, isLead, isRoom, leadId } from '../repository.ts';
import { cleanerFor, findPrivate } from '../sharing/findPrivate.ts';
import { withFrontMatter } from './frontMatter.ts';
import { slug } from './names.ts';

type SharedBot = ReturnType<typeof shareBot>;
type SharedRoutine = ReturnType<typeof shareRoutines>[number];
type Keys = Map<string, string>;
type Clean = (text: unknown) => string;

const FOLDER = path.join(os.homedir(), 'Brok/teams');
const LEAD = 'You lead this team: hand work to the Bot whose job fits and report back to the person.';

async function cleanerForTeam(bots: Agent[]): Promise<Clean> {
  const names = new Set(everyId().map(id => findBot(id)?.name.toLowerCase()));
  const found = (await Promise.all(bots.map(findPrivate))).flatMap(looked => looked.found);
  return cleanerFor(
    found.filter(({ text }) => !names.has(text.toLowerCase())),
    [],
  );
}

function writeSkills(folder: string, bot: Agent, clean: Clean) {
  const skills = Skills.list(bot.id);
  for (const { id, description, body } of skills) {
    const place = path.join(folder, 'skills', id);
    fs.mkdirSync(place, { recursive: true });
    fs.writeFileSync(
      path.join(place, 'SKILL.md'),
      `---\nname: ${id}\ndescription: ${JSON.stringify(clean(description))}\n---\n\n${clean(body.trim())}\n`,
    );
  }
  return skills.map(({ id }) => id);
}
const shareBot = (bot: Agent, keys: Keys, skills: string[], clean: Clean) => ({
  key: keys.get(bot.id),
  name: bot.name,
  title: clean(bot.purpose || bot.title),
  description: clean(bot.purpose),
  soul: isLead(bot.id) ? LEAD : clean(bot.description),
  ...(bot.model ? { model: bot.model } : {}),
  appearance: { color: bot.avatarColor || 'blue' },
  ...(skills.length ? { skills } : {}),
});
const shareRooms = (keys: Keys, clean: Clean) =>
  everyRoom()
    .map(({ name, description, memberAgentIds }) => ({
      key: slug(name),
      name,
      ...(description ? { bulletin: clean(description) } : {}),
      members: (memberAgentIds || []).flatMap(id => keys.get(id) ?? []),
    }))
    .filter(({ members }) => members.length);
const shareRoutines = (keys: Keys, clean: Clean) =>
  everyRoutine()
    .filter(({ agentId }) => keys.has(agentId))
    .map(({ name, agentId, prompt, schedule }) => ({
      key: slug(clean(name)),
      name: clean(name),
      agent: keys.get(agentId),
      prompt: clean(prompt),
      schedule: /^@email/.test(schedule) ? '@email' : schedule,
      enabledAfterInstall: false,
    }));

const aboutTeam = (name: string) => ({
  brokteam: 1,
  id: slug(name),
  release: '1.0.0',
  name,
  tagline: 'A team shared from Brok.',
  summary:
    'Bots, skills, rooms and routines arrive as new copies; routines start paused and chats, memories and keys never travel.',
  category: 'Community',
  author: { name: 'Brok user' },
  license: 'Unspecified',
  outcomes: ['Recreate this team without chat history or private settings.'],
  setupMinutes: 3,
  requirements: { apps: [], capabilities: [] },
});

function readableText(
  team: string,
  leader: string | undefined,
  bots: SharedBot[],
  routines: SharedRoutine[],
) {
  const times = routines.map(({ name, agent, schedule }) => `- ${name} (${agent}): ${schedule}`);
  return [
    `# ${team}`,
    '',
    'A team shared from Brok.',
    '',
    '## Activation',
    '',
    'Import this folder in Brok (ask Brok to import a team and give it the folder or its link), or give this file and its skills folder to any AI agent and ask it to work as these bots.',
    '',
    '## Team',
    '',
    ...bots.flatMap(({ name, title, soul }) => [`### ${name}`, '', title, '', soul, '']),
    '## Chief of Staff',
    '',
    bots.find(({ key }) => key === leader)?.name || '',
    '',
    '## Routines',
    '',
    ...(times.length ? times : ['None.']),
    '',
    '## Completion rule',
    '',
    'Nothing here holds chats, memory, keys or passwords. Routines arrive paused.',
    '',
  ].join('\n');
}

const chosenBots = (wanted?: string[]) =>
  (wanted?.length ? wanted : everyId()).map(findBot).filter((bot): bot is Agent => !!bot && !isRoom(bot.id));

function emptyFolder(team: string) {
  const folder = path.join(FOLDER, slug(team));
  fs.rmSync(folder, { recursive: true, force: true });
  fs.mkdirSync(folder, { recursive: true });
  return folder;
}

export async function exportTeam({ name, bots: wanted }: { name?: string; bots?: string[] } = {}) {
  const chosen = chosenBots(wanted);
  if (!chosen.length) throw new Error('No Bots to share');
  const keys: Keys = new Map(chosen.map(bot => [bot.id, slug(bot.name)]));
  const team = name || 'My Brok team';
  const clean = await cleanerForTeam(chosen);
  const folder = emptyFolder(team);
  const agents = chosen.map(bot => shareBot(bot, keys, writeSkills(folder, bot, clean), clean));
  const rooms = shareRooms(keys, clean);
  const routines = shareRoutines(keys, clean);
  const leader = keys.get(leadId()!) || agents[0]!.key;
  const meta = {
    ...aboutTeam(team),
    team: { name: team, leader },
    agents,
    ...(rooms.length ? { rooms } : {}),
    ...(routines.length ? { routines } : {}),
  };
  const file = path.join(folder, 'team.md');
  fs.writeFileSync(file, withFrontMatter(meta, readableText(team, leader, agents, routines)));
  const namesOf = (shared: { name: string }[]) => shared.map(item => item.name);
  return {
    folder,
    file,
    bots: namesOf(agents),
    rooms: namesOf(rooms),
    routines: namesOf(routines),
    at: now(),
  };
}
