import * as Gateway from '../gateway/index.ts';
import * as Platform from '../../lib/platform.ts';
import * as Plugins from './index.ts';
import { Teams, everyBot } from '../bots/index.ts';
import { OK } from '../../lib/reply.ts';
import type { ServerChange } from './types.ts';

interface Posted<Input> {
  input: Input;
}

export const open = {
  '/brok/plugins': () => {
    const { cli, mcp, onPath } = Plugins.launchers();
    const bots = everyBot().map(({ id, name }) => ({ id, name }));
    return { servers: Plugins.list(), keys: Gateway.keyState(), bots, cli, mcp, onPath };
  },
};

export const posts = {
  '/brok/plugins/add': ({ input }: Posted<{ text?: string; values?: Record<string, string> }>) =>
    Plugins.add(input.text, input.values || {}),
  '/brok/plugins/remove': ({ input }: Posted<{ name: string }>) => {
    Plugins.remove(input.name);
    return OK;
  },
  '/brok/plugins/set': ({ input }: Posted<ServerChange & { name: string }>) => {
    Plugins.setServer(input.name, input);
    return OK;
  },
  '/brok/plugins/team-key': () => ({ key: Gateway.newTeamKey() }),
  '/brok/plugins/team-key-clear': () => {
    Gateway.clearTeamKey();
    return OK;
  },
  '/brok/plugins/bot-key': ({ input }: Posted<{ id: string }>) => ({ key: Gateway.newBotKey(input.id) }),
  '/brok/plugins/bot-key-clear': ({ input }: Posted<{ id: string }>) => {
    Gateway.clearBotKey(input.id);
    return OK;
  },
  '/brok/plugins/import-preview': async ({ input }: Posted<{ source?: string }>) =>
    (await Teams.preview(input.source)).plan,
  '/brok/plugins/import': ({ input }: Posted<{ source?: string }>) => Teams.install(input.source),
  '/brok/plugins/export': async ({ input }: Posted<{ name?: string; bots?: string[] }>) => {
    const team = await Teams.exportTeam(input);
    Platform.reveal(team.file);
    return team;
  },
};
