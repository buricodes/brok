import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  addedServerSchema,
  addedTeamSchema,
  newKeySchema,
  pluginsSchema,
  savedTeamSchema,
  teamPlanSchema,
  type OwnServer,
  type Plugins,
} from '@shared/plugins.ts';
import { getFromBrok, postToBrok } from '@/lib/api.ts';
import { doneSchema, wordsOf } from '@/lib/saving.ts';

const PLUGINS = ['plugins'];

export const usePlugins = () =>
  useQuery({ queryKey: PLUGINS, queryFn: () => getFromBrok('/brok/plugins', pluginsSchema) });

export function usePluginChanges(onSaid: (message: string) => void) {
  const queries = useQueryClient();
  const reload = () => void queries.invalidateQueries({ queryKey: PLUGINS });

  async function attempt<Answer>(request: Promise<Answer>) {
    try {
      return await request;
    } catch (problem) {
      onSaid(wordsOf(problem));
      return undefined;
    }
  }
  async function change(action: string, input: object) {
    const answer = await attempt(postToBrok(`/brok/plugins/${action}`, input, doneSchema));
    if (answer) reload();
    return !!answer;
  }
  async function newKey(action: string, input: object) {
    const answer = await attempt(postToBrok(`/brok/plugins/${action}`, input, newKeySchema));
    if (answer) reload();
    return answer?.key;
  }

  return {
    async addServer(text: string, values: Record<string, string>) {
      const answer = await attempt(postToBrok('/brok/plugins/add', { text, values }, addedServerSchema));
      if (answer && 'added' in answer) {
        onSaid(`Added ${answer.added.join(', ')}. Bots have it from their next turn.`);
        reload();
      }
      return answer;
    },
    chooseBots(name: string, bots: string[]) {
      queries.setQueryData<Plugins>(PLUGINS, plugins => plugins && withServer(plugins, name, { bots }));
      void change('set', { name, bots });
    },
    useServer: (name: string, enabled: boolean) => void change('set', { name, enabled }),
    removeServer: (name: string) => void change('remove', { name }),
    newTeamKey: () => newKey('team-key', {}),
    removeTeamKey: () => change('team-key-clear', {}),
    newBotKey: (id: string) => newKey('bot-key', { id }),
    removeBotKey: (id: string) => void change('bot-key-clear', { id }),
    lookInside: (source: string) =>
      attempt(postToBrok('/brok/plugins/import-preview', { source }, teamPlanSchema)),
    async addTeam(source: string) {
      const added = await attempt(postToBrok('/brok/plugins/import', { source }, addedTeamSchema));
      if (added) onSaid(`Added ${added.team}: ${added.bots.join(', ') || 'no new Bots'}`);
      return !!added;
    },
    async shareTeam(name: string) {
      const saved = await attempt(postToBrok('/brok/plugins/export', { name }, savedTeamSchema));
      if (saved) onSaid(`Saved in ${saved.file}`);
    },
  };
}
export type PluginChanges = ReturnType<typeof usePluginChanges>;

const withServer = (plugins: Plugins, name: string, change: Partial<OwnServer>): Plugins => ({
  ...plugins,
  servers: plugins.servers.map(server => (server.name === name ? { ...server, ...change } : server)),
});
