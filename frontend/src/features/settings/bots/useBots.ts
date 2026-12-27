import { useQuery, useQueryClient } from '@tanstack/react-query';
import { blockedSitesSchema, teamSchema, type BotSettings, type Team } from '@shared/bots.ts';
import { callBrok, getFromBrok, postToBrok } from '@/lib/api.ts';
import { doneSchema, wordsOf } from '@/lib/saving.ts';

const TEAM = ['bots'];
const BLOCKED_SITES = ['blocked-sites'];

type Choices = Partial<Pick<BotSettings, 'access' | 'notify' | 'again' | 'films' | 'checks' | 'logins'>>;
type Typed = { reach: string } | { blockedTools: string } | { capDay: string } | { capMonth: string };

interface BotChanges {
  onSaid: (message: string) => void;
  onTeamChanged: () => void;
}

export const useTeam = () =>
  useQuery({ queryKey: TEAM, queryFn: () => getFromBrok('/brok/bots', teamSchema) });

export function useBotChanges({ onSaid, onTeamChanged }: BotChanges) {
  const queries = useQueryClient();
  const showProblem = (problem: unknown) => onSaid(wordsOf(problem));

  function show(botId: string, change: Partial<BotSettings>) {
    queries.setQueryData<Team>(
      TEAM,
      team =>
        team && { ...team, bots: team.bots.map(bot => (bot.id === botId ? { ...bot, ...change } : bot)) },
    );
  }

  async function send(request: Promise<unknown>, whenSaved?: string) {
    try {
      await request;
      if (whenSaved) onSaid(whenSaved);
    } finally {
      await queries.invalidateQueries({ queryKey: TEAM });
    }
  }

  const saveBot = (botId: string, change: Choices | Typed | { paused: boolean }, whenSaved?: string) =>
    send(postToBrok('/brok/bots/set', { id: botId, ...change }, doneSchema), whenSaved);

  return {
    async saveTyped(botId: string, typed: Typed, whenSaved: string) {
      await saveBot(botId, typed, whenSaved);
      return queries.getQueryData<Team>(TEAM)?.bots.find(bot => bot.id === botId);
    },
    choose(botId: string, choice: Choices) {
      show(botId, choice);
      saveBot(botId, choice).catch(showProblem);
    },
    choosePosting(botId: string, posting: 'on' | 'off') {
      show(botId, { posting });
      send(callBrok('x-on', { agentId: botId, on: posting === 'on' }, doneSchema))
        .catch(showProblem)
        .finally(onTeamChanged);
    },
    pause(botId: string, paused: boolean) {
      saveBot(botId, { paused }).catch(showProblem);
    },
    pauseAll(paused: boolean) {
      send(postToBrok('/brok/bots/pause-all', { paused }, doneSchema))
        .then(onTeamChanged)
        .catch(showProblem);
    },
  };
}
export type BotActions = ReturnType<typeof useBotChanges>;

export function useBlockedSites(onProblem: (message: string) => void) {
  const queries = useQueryClient();
  const { data } = useQuery({
    queryKey: BLOCKED_SITES,
    queryFn: () => callBrok('blocked-sites', {}, blockedSitesSchema),
  });
  function allow(host: string) {
    callBrok('site-allow', { host }, blockedSitesSchema)
      .then(left => queries.setQueryData(BLOCKED_SITES, left))
      .catch(problem => onProblem(wordsOf(problem)));
  }
  return { sites: data?.sites ?? [], allow };
}
