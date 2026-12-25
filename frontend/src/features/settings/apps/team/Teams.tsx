import { useState } from 'react';
import type { TeamPlan } from '@shared/plugins.ts';
import { Button } from '@/components/Button.tsx';
import { Fold } from '@/components/Fold.tsx';
import { Input } from '@/components/Input.tsx';
import { useKeptState } from '@/lib/useKeptState.ts';
import { SettingRow } from '../../SettingRow.tsx';
import { SettingsSection } from '../../SettingsSection.tsx';
import type { PluginChanges } from '../usePlugins.ts';

const USUAL_NAME = 'My Brok team';

interface TeamsProps {
  changes: PluginChanges;
  onTeamChanged: () => void;
}

export function Teams({ changes, onTeamChanged }: TeamsProps) {
  const [link, setLink] = useKeptState('apps.team-link', '');
  const [plan, setPlan] = useKeptState<TeamPlan | undefined>('apps.team-plan', undefined);
  const [name, setName] = useKeptState('apps.team-name', USUAL_NAME);
  const [isReading, setIsReading] = useState(false);

  async function lookInside() {
    setIsReading(true);
    const found = await changes.lookInside(link.trim());
    if (found) setPlan(found);
    setIsReading(false);
  }
  async function add() {
    if (!(await changes.addTeam(link.trim()))) return;
    setPlan(undefined);
    setLink('');
    onTeamChanged();
  }

  return (
    <SettingsSection
      title="Teams"
      description="Add a ready made team from a GitHub link or a folder. Chats, memories and keys never travel, and routines arrive paused."
    >
      <div className="mt-10 flex flex-wrap items-center gap-8">
        <Input
          aria-label="Link to a team"
          placeholder="https://github.com/you/your-teams/tree/main/teams/growth"
          value={link}
          onChange={event => setLink(event.target.value)}
          className="w-[min(420px,100%)]"
        />
        <Button disabled={isReading} onClick={lookInside}>
          {isReading ? 'Reading…' : 'Look inside'}
        </Button>
      </div>
      <Fold isOpen={!!plan}>
        {plan && <Plan plan={plan} onAdd={add} onCancel={() => setPlan(undefined)} />}
      </Fold>
      <SettingRow
        title="Share your team"
        note="A folder with every Bot, their skills, rooms and paused routines"
      >
        <Input
          aria-label="Name for your team"
          value={name}
          onChange={event => setName(event.target.value)}
          className="w-180"
        />
        <Button onClick={() => void changes.shareTeam(name.trim() || USUAL_NAME)}>Export</Button>
      </SettingRow>
    </SettingsSection>
  );
}

interface PlanProps {
  plan: TeamPlan;
  onAdd: () => void;
  onCancel: () => void;
}

const namesIn = (list: { name?: string | null }[]) => list.map(({ name }) => name).join(', ');

function noteOn({ skip, renamed, purpose }: TeamPlan['bots'][number]) {
  if (skip) return `Left out: ${skip}`;
  return renamed ? `${purpose} You already have a ${renamed}, so this one gets a new name.` : purpose;
}

function Plan({ plan, onAdd, onCancel }: PlanProps) {
  const { name, tagline, bots, rooms, routines } = plan;
  return (
    <div className="pt-14">
      <b className="text-body leading-20 font-semibold">{name}</b>
      {tagline && <p className="text-pretty text-dim">{tagline}</p>}
      {bots.map((bot, index) => (
        <SettingRow key={index} title={bot.name} note={noteOn(bot)} />
      ))}
      {!!rooms.length && <p className="text-pretty text-dim">{`Rooms: ${namesIn(rooms)}`}</p>}
      {!!routines.length && (
        <p className="text-pretty text-dim">{`Routines, paused: ${namesIn(routines)}`}</p>
      )}
      <div className="mt-10 flex flex-wrap items-center gap-8">
        <Button look="primary" onClick={onAdd}>
          Add this team
        </Button>
        <Button look="quiet" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
