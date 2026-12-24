import * as Gateway from '../gateway.mjs';
import * as Platform from '../platform.mjs';
import * as Plugins from '../plugins.mjs';
import * as Teams from '../teams.mjs';
import { everyBot } from './bots.mjs';
import { OK } from './reply.mjs';

export const open = {
  '/brok/plugins': () => {
    const { cli, mcp, onPath } = Plugins.launchers();
    const bots = everyBot().map(({ id, name }) => ({ id, name }));
    return { servers: Plugins.list(), keys: Gateway.keyState(), bots, cli, mcp, onPath };
  },
};

export const posts = {
  '/brok/plugins/add': ({ input }) => Plugins.add(input.text, input.values || {}),
  '/brok/plugins/remove': ({ input }) => {
    Plugins.remove(input.name);
    return OK;
  },
  '/brok/plugins/set': ({ input }) => {
    Plugins.setServer(input.name, input);
    return OK;
  },
  '/brok/plugins/team-key': () => ({ key: Gateway.newTeamKey() }),
  '/brok/plugins/team-key-clear': () => {
    Gateway.clearTeamKey();
    return OK;
  },
  '/brok/plugins/bot-key': ({ input }) => ({ key: Gateway.newBotKey(input.id) }),
  '/brok/plugins/bot-key-clear': ({ input }) => {
    Gateway.clearBotKey(input.id);
    return OK;
  },
  '/brok/plugins/import-preview': async ({ input }) => (await Teams.preview(input.source)).plan,
  '/brok/plugins/import': ({ input }) => Teams.install(input.source),
  '/brok/plugins/export': ({ input }) => {
    const team = Teams.exportTeam(input);
    Platform.reveal(team.file);
    return team;
  },
};
