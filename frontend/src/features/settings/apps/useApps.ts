import { useQuery, useQueryClient } from '@tanstack/react-query';
import { appsSchema, reopenedSchema, type App, type Apps } from '@shared/apps.ts';
import { callBrok } from '@/lib/api.ts';
import { doneSchema, wordsOf } from '@/lib/saving.ts';

const APPS = ['apps'];
const LOOK_AGAIN_MS = 3000;

export const useApps = () =>
  useQuery({
    queryKey: APPS,
    queryFn: () => callBrok('apps', {}, appsSchema),
    refetchInterval: ({ state }) => (state.data?.apps.some(app => app.wait) ? LOOK_AGAIN_MS : false),
    refetchIntervalInBackground: true,
  });

export function useAppChanges(onSaid: (message: string) => void) {
  const queries = useQueryClient();
  const showProblem = (problem: unknown) => onSaid(wordsOf(problem));
  const reload = () => void queries.invalidateQueries({ queryKey: APPS });
  const show = (change: (apps: Apps) => Apps) =>
    queries.setQueryData<Apps>(APPS, apps => apps && change(apps));
  const showProblemAndReload = (problem: unknown) => {
    showProblem(problem);
    reload();
  };

  async function send(action: string, input: object) {
    queries.setQueryData<Apps>(APPS, await callBrok(action, input, appsSchema));
  }

  return {
    connect(id: string) {
      show(apps => withConnecting(apps, id));
      send('app-connect', { id }).catch(reload);
    },
    connectLink: (link: string) => send('app-connect', { link }),
    addAnother(id: string) {
      send('app-another', { id }).catch(showProblemAndReload);
    },
    async rename(id: string, name: string) {
      try {
        await send('app-name', { id, name });
        return true;
      } catch (problem) {
        showProblem(problem);
        return false;
      }
    },
    openAgain(id: string) {
      callBrok('app-reopen', { id }, reopenedSchema)
        .then(({ ok }) => {
          if (!ok) reload();
        })
        .catch(showProblem);
    },
    cancel(id: string) {
      send('app-cancel', { id }).catch(showProblem);
    },
    async disconnect(id: string) {
      try {
        await send('app-remove', { id });
        return true;
      } catch (problem) {
        showProblem(problem);
        return false;
      }
    },
    letIn(app: App, botId: string) {
      const bots = app.bots.includes(botId) ? app.bots.filter(id => id !== botId) : [...app.bots, botId];
      show(apps => withApp(apps, app.id, { bots }));
      callBrok('app-bots', { id: app.id, bots }, doneSchema).catch(showProblemAndReload);
    },
  };
}
export type AppChanges = ReturnType<typeof useAppChanges>;

const withApp = (apps: Apps, id: string, change: Partial<App>): Apps => ({
  ...apps,
  apps: apps.apps.map(app => (app.id === id ? { ...app, ...change } : app)),
});

function withConnecting(apps: Apps, id: string): Apps {
  const faults = Object.fromEntries(Object.entries(apps.faults).filter(([app]) => app !== id));
  if (apps.apps.some(app => app.id === id))
    return { ...withApp(apps, id, { wait: true, fault: '' }), faults };
  const name = apps.catalog.find(app => app.id === id)?.name ?? id;
  const connecting: App = {
    id,
    kind: id,
    name,
    label: '',
    full: name,
    at: Date.now(),
    bots: [apps.main],
    state: 'new',
    wait: true,
    fault: '',
  };
  return { ...apps, faults, apps: [connecting, ...apps.apps] };
}
