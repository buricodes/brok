import * as Platform from '../../../lib/platform.ts';
import type { BotTool } from '../../tools/index.ts';
import * as Teams from '../teams/index.ts';
import type { PlannedBot, TeamPlan } from '../types.ts';
import { onlyLead } from './shared.ts';
import { text } from '../../../lib/toolInput.ts';

const listed = (before: string, names: string[], after = '') =>
  names.length ? before + names.join(', ') + after : '';

async function share(_agentId: string, asked: { name?: string; bots?: string[] }) {
  const { file, bots, rooms, routines } = await Teams.exportTeam(asked);
  Platform.reveal(file);
  return `Saved ${file} with ${bots.join(', ')}${listed(', rooms ', rooms)}${listed(', routines ', routines)}. It is open in Finder.`;
}

function aboutBot({ name, purpose, skip, renamed, skills }: PlannedBot) {
  return [
    `- ${name}`,
    purpose ? `, ${purpose}` : '',
    skip ? ` (skipped: ${skip})` : '',
    renamed ? ` (renamed, there is already a ${renamed})` : '',
    skills.length ? ` [${skills.length} skills]` : '',
  ].join('');
}
function aboutPlan({ name, tagline, bots, rooms, routines, apps }: TeamPlan) {
  const namesOf = (items: { name: string }[]) => items.map(item => item.name);
  const appNames = apps.map(app => (typeof app === 'string' ? app : app.name || String(app)));
  return [
    `Team “${name}”${tagline ? `: ${tagline}` : ''}`,
    'Bots:',
    ...bots.map(aboutBot),
    listed('Rooms: ', namesOf(rooms)),
    listed('Routines (paused): ', namesOf(routines)),
    listed('Apps it expects: ', appNames),
    'Call again with confirm true to add it.',
  ]
    .filter(Boolean)
    .join('\n');
}
async function bringIn({ source, confirm }: { source: string; confirm?: boolean }) {
  if (!confirm) return aboutPlan((await Teams.preview(source)).plan);
  const { team, bots, skipped, rooms, routines } = await Teams.install(source);
  return [
    `Added “${team}”: ${bots.join(', ') || 'no new Bots'}.`,
    listed(' Skipped ', skipped, '.'),
    listed(' Rooms: ', rooms, '.'),
    listed(' Paused routines: ', routines, " (switch them on in each Bot's routines when wanted)."),
  ].join('');
}

export const exportTeam: BotTool = {
  name: 'export_team',
  description:
    'Share the team: writes a portable team folder (team.md plus skills) with the chosen Bots, their briefs, skills, rooms and routines (paused). Chats, memories, keys and logins never go in. Opens the folder in Finder. Use when the user wants to share, back up or publish their Bots or a department.',
  inputSchema: {
    type: 'object',
    properties: {
      name: text('Team name'),
      bots: {
        type: 'array',
        items: { type: 'string' },
        description: 'Bot names or ids; leave out for every Bot',
      },
    },
  },
  run: share,
};

export const importTeam: BotTool = {
  name: 'import_team',
  description:
    'Add a ready made team of Bots from a team file: a GitHub link (a GitHub folder with a team.md, or one shared from Brok), a link to a team.md, a folder on this Mac, or pasted Markdown that starts with ---. First call without confirm to see what it would add, tell the user in a line or two, and call again with confirm true once they agree. Bots arrive with their briefs and skills, rooms are recreated, routines arrive paused. Only Brok can do this.',
  inputSchema: {
    type: 'object',
    required: ['source'],
    properties: {
      source: text('Link, folder path or Markdown'),
      confirm: { type: 'boolean', description: 'true to actually add it' },
    },
  },
  run: onlyLead(bringIn),
};
