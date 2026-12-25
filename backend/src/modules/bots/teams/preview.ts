import { isNameTaken } from '../repository.ts';
import type { PlannedBot, Playbook, TeamAgent, TeamFile, TeamPlan, TeamSource } from '../types.ts';
import { readTeamFile } from './frontMatter.ts';
import { colourOf, slug } from './names.ts';
import { toCron } from './schedule.ts';
import { load } from './source.ts';

type NamedAgent = TeamAgent & { name: string };
type KeyedPlaybook = Playbook & { key: string };

const MODELS = ['opus', 'sonnet', 'haiku'];
const NAME_LENGTH = 36;
const PURPOSE_LENGTH = 120;
const INSTRUCTIONS_LENGTH = 8000;
const WEEKDAYS_AT_NINE = '0 9 * * 1-5';

function skillFromPlaybook(key: string, { name, summary, triggers, instructions, steps }: Playbook) {
  const title = name || key;
  const when = triggers?.length ? `Use when: ${triggers.join(', ')}.\n\n` : '';
  return `---\ndescription: ${JSON.stringify(summary || title)}\n---\n\n# ${title}\n\n${when}${instructions || steps || ''}`;
}
function skillsFrom({ playbooks }: TeamFile, fromFile: TeamSource['skill']) {
  const keyed = (playbooks || []).filter((book): book is KeyedPlaybook => !!book?.key);
  const books = Object.fromEntries(keyed.map(book => [book.key, book]));
  return async (name: string) => {
    const book = books[name];
    return book ? skillFromPlaybook(name, book) : fromFile(name);
  };
}

function freeName(wanted: string) {
  let name = wanted;
  for (let number = 2; isNameTaken(name); number++) name = `${wanted} ${number}`;
  return name;
}
function planBot(agent: NamedAgent, leader?: string): PlannedBot {
  const { key, title, description, model, skills, playbooks, appearance } = agent;
  const instructions = agent.soul || agent.instructions || agent.prompt || '';
  const wanted = String(agent.name).slice(0, NAME_LENGTH);
  const name = freeName(wanted);
  return {
    key: key || slug(agent.name),
    name,
    renamed: name !== wanted ? wanted : '',
    purpose: String(title || description || '').slice(0, PURPOSE_LENGTH),
    instructions: String(instructions || description || '').slice(0, INSTRUCTIONS_LENGTH),
    colour: colourOf(appearance?.color),
    model: MODELS.find(known => String(model || '').includes(known)),
    skills: [...new Set([...(skills || []), ...(playbooks || [])])],
    skip: key === leader && !instructions.trim() ? 'Brok leads this team' : '',
  };
}

function planTeam(file: TeamFile): TeamPlan {
  const agents = (file.agents || []).filter((agent): agent is NamedAgent => !!agent?.name);
  return {
    name: file.name || file.team?.name || 'Team',
    tagline: file.tagline || '',
    bots: agents.map(agent => planBot(agent, file.team?.leader)),
    rooms: (file.rooms || []).map(({ name, bulletin, description, members }) => ({
      name,
      description: bulletin || description || '',
      members: members || [],
    })),
    routines: (file.routines || []).map(routine => ({
      name: routine.name,
      agent: routine.agent || routine.bot || routine.owner,
      prompt: routine.prompt || routine.instructions || '',
      schedule: toCron(routine.schedule) || WEEKDAYS_AT_NINE,
    })),
    apps: file.requirements?.apps || [],
  };
}

export async function preview(source: unknown): Promise<{ plan: TeamPlan; skill: TeamSource['skill'] }> {
  const { text, skill } = await load(source);
  const file = readTeamFile(text);
  return { skill: skillsFrom(file, skill), plan: planTeam(file) };
}
