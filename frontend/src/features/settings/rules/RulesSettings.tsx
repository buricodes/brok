import type { Rule } from '@shared/rules.ts';
import type { BotLook } from '@shared/usage.ts';
import { ProblemNote } from '@/components/ProblemNote.tsx';
import { TextButton } from '@/components/TextButton.tsx';
import { useRememberedCount } from '@/lib/useRememberedCount.ts';
import { SettingsPage } from '../SettingsPage.tsx';
import { FreeFolders } from './FreeFolders.tsx';
import { NewRule } from './NewRule.tsx';
import { RuleRow } from './RuleRow.tsx';
import { WaitingRules } from './WaitingRules.tsx';
import { useRules } from './useRules.ts';

const USUAL_ROWS = 3;

export interface TeamMember extends BotLook {
  room?: boolean;
}
interface RulesSettingsProps {
  team: TeamMember[];
  mainBot: string;
  onProblem: (message: string) => void;
}

function botsUnder({ every, bots }: Rule, team: TeamMember[]) {
  if (every) return team.filter(member => !member.room);
  return bots.flatMap(id => team.find(member => member.id === id) ?? []);
}

export function RulesSettings({ team, mainBot, onProblem }: RulesSettingsProps) {
  const { rules, problem, fault, removed, newest, isAdding, ...actions } = useRules(onProblem);
  const rows = useRememberedCount('rules', USUAL_ROWS, rules?.length);
  return (
    <SettingsPage
      title="Your rules"
      description="What your Bots may do without asking you. Everything else is still checked as usual, and passwords and keys always stay out of reach."
    >
      <NewRule isAdding={isAdding} onAdd={actions.add} />
      {fault && (
        <p role="alert" className="text-problem">
          {fault}
        </p>
      )}
      {removed && <Removed rule={removed} onUndo={() => actions.bringBack(removed)} />}
      {!rules && !problem && <WaitingRules rows={rows} />}
      {!rules && problem && <ProblemNote message={problem} />}
      {rules?.length === 0 && (
        <p className="mt-26 max-w-no-rules text-dim">
          No rules yet. Write one above, or press “From now on…” the next time a Bot asks you something.
        </p>
      )}
      {!!rules?.length && (
        <>
          <div className="mt-14">
            {rules.map(rule => (
              <RuleRow
                key={rule.id}
                rule={rule}
                bots={botsUnder(rule, team)}
                mainBot={mainBot}
                isNew={rule.id === newest}
                onTurn={() => actions.turn(rule)}
                onRemove={() => actions.remove(rule)}
              />
            ))}
          </div>
          <p className="mt-22 text-dim">When two rules disagree, the stricter one wins.</p>
        </>
      )}
      <FreeFolders team={team} mainBot={mainBot} onProblem={onProblem} />
    </SettingsPage>
  );
}

function Removed({ rule, onUndo }: { rule: Rule; onUndo: () => void }) {
  const effect = rule.level === 'free' ? 'Your Bots ask you again.' : 'It no longer holds them back.';
  return (
    <div className="mt-14 flex animate-lift-row flex-wrap items-center gap-x-8 gap-y-4">
      <span role="status">{`Rule removed. ${effect}`}</span>
      <TextButton onClick={onUndo}>Undo</TextButton>
    </div>
  );
}
