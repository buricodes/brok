import { ProblemNote } from '@/components/ProblemNote.tsx';
import { useKeptState } from '@/lib/useKeptState.ts';
import { SettingsPage } from '../SettingsPage.tsx';
import { BlockedSites } from './BlockedSites.tsx';
import { BotRow } from './BotRow.tsx';
import { PauseEveryBot } from './PauseEveryBot.tsx';
import { WaitingTeam, type KnownTeam } from './WaitingTeam.tsx';
import { useBotChanges, useTeam } from './useBots.ts';

interface BotsSettingsProps {
  known: KnownTeam;
  onGoTo: (page: string) => void;
  onTeamChanged: () => void;
  onSaid: (message: string) => void;
}

export function BotsSettings(props: BotsSettingsProps) {
  return (
    <SettingsPage title="Bots" description="How much each Bot can do before it asks, and when it speaks up.">
      <Team {...props} />
    </SettingsPage>
  );
}

function Team({ known, onGoTo, onTeamChanged, onSaid }: BotsSettingsProps) {
  const [openBot, setOpenBot] = useKeptState('bots.open', '');
  const { data: team, error } = useTeam();
  const actions = useBotChanges({ onSaid, onTeamChanged });
  if (!team) return error ? <ProblemNote message={error.message} /> : <WaitingTeam {...known} />;
  return (
    <>
      <div className="mt-18">
        {team.bots.map(bot => (
          <BotRow
            key={bot.id}
            bot={bot}
            mainBot={team.main}
            isPaused={bot.paused || (team.pausedAll && bot.id !== team.main)}
            isOpen={bot.id === openBot}
            actions={actions}
            onToggle={() => setOpenBot(bot.id === openBot ? '' : bot.id)}
            onChangeModel={() => onGoTo('models')}
            onSaid={onSaid}
          />
        ))}
      </div>
      <PauseEveryBot isPaused={team.pausedAll} onChange={actions.pauseAll} />
      <BlockedSites onProblem={onSaid} />
    </>
  );
}
