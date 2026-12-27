import type { BotSettings } from '@shared/bots.ts';
import { Button } from '@/components/Button.tsx';
import { useModels } from '../useModels.ts';
import { BotLine } from './BotLine.tsx';
import { ChoiceLine } from './ChoiceLine.tsx';
import { ACCESS, accessOf, CHECKS, FILMS, NOTIFY, POSTING, REMINDERS } from './choices.ts';
import { ReachRules } from './ReachRules.tsx';
import type { BotActions } from './useBots.ts';
import { WorkerDetails } from './WorkerDetails.tsx';

interface BotDetailsProps {
  bot: BotSettings;
  isMain: boolean;
  actions: BotActions;
  onChangeModel: () => void;
  onSaid: (message: string) => void;
}

export function BotDetails({ bot, isMain, actions, onChangeModel, onSaid }: BotDetailsProps) {
  const model = useModels().data?.bots.find(({ id }) => id === bot.id)?.brain;
  return (
    <div className="grid gap-12 pt-2 pb-20 roomy:ps-48">
      <ChoiceLine
        title="Before it acts"
        label={`What ${bot.name} does before it acts`}
        options={ACCESS}
        value={accessOf(bot)}
        onChange={access => actions.choose(bot.id, { access })}
      />
      <ChoiceLine
        title="Tells you about"
        label={`What ${bot.name} tells you about`}
        options={NOTIFY}
        value={bot.notify}
        onChange={notify => actions.choose(bot.id, { notify })}
      />
      <ReachRules bot={bot} actions={actions} onSaid={onSaid} />
      <ChoiceLine
        title="When you go quiet"
        note="It asks once more if it cannot go on without your answer"
        label={`Reminders from ${bot.name}`}
        options={REMINDERS}
        value={bot.again}
        onChange={again => actions.choose(bot.id, { again })}
      />
      <ChoiceLine
        title="Films what it builds"
        note="It uses the page from start to finish and sends you the film"
        label={`Films from ${bot.name}`}
        options={FILMS}
        value={bot.films}
        onChange={films => actions.choose(bot.id, { films })}
      />
      {!isMain && (
        <ChoiceLine
          title="Has its work checked"
          note="Another Bot tries out what it built and compares it with your words"
          label={`Checks for ${bot.name}`}
          options={CHECKS}
          value={bot.checks}
          onChange={checks => actions.choose(bot.id, { checks })}
        />
      )}
      {bot.posting && (
        <ChoiceLine
          title="Posts and messages on X"
          note="Only what you approve in its chat"
          label={`Posting on X for ${bot.name}`}
          options={POSTING}
          value={bot.posting}
          onChange={posting => actions.choosePosting(bot.id, posting)}
        />
      )}
      <BotLine title="Model" note={model && `${model.name} ${model.where}`}>
        <Button onClick={onChangeModel}>Change</Button>
      </BotLine>
      {!isMain && <WorkerDetails bot={bot} actions={actions} onSaid={onSaid} />}
    </div>
  );
}
