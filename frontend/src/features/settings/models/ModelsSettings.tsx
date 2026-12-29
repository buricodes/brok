import type { BrainWish, Models } from '@shared/models.ts';
import { ProblemNote } from '@/components/ProblemNote.tsx';
import { SettingsPage } from '../SettingsPage.tsx';
import { useModels } from '../useModels.ts';
import { EachBot } from './EachBot.tsx';
import { EveryBot } from './EveryBot.tsx';
import { OpenModels } from './local/OpenModels.tsx';
import { usePicker } from './picker/usePicker.ts';
import { PlanRunsOut } from './PlanRunsOut.tsx';
import { Sources } from './Sources.tsx';
import { useModelChanges } from './useModelChanges.ts';
import { WithoutClaudeCode } from './WithoutClaudeCode.tsx';

interface ModelsSettingsProps {
  onGoTo: (page: string) => void;
  onModelChanged: (botId: string) => void;
  onSaid: (message: string) => void;
}

export function ModelsSettings(props: ModelsSettingsProps) {
  const { data: models, error } = useModels();
  return (
    <SettingsPage
      title="Models"
      description="What thinks for each Bot, and where it runs. Changes apply from the Bot's next turn."
    >
      {models && <Choices models={models} {...props} />}
      {!models && error && <ProblemNote message={error.message} />}
      {!models && !error && <p className="mt-22 text-dim">Looking at what you have…</p>}
    </SettingsPage>
  );
}

function Choices({ models, onGoTo, onModelChanged, onSaid }: ModelsSettingsProps & { models: Models }) {
  const picker = usePicker();
  const changes = useModelChanges({ onSaid, onModelChanged });
  const rows = {
    models,
    picker,
    changing: changes.changing,
    onChoose: (target: string, brain: BrainWish | null) => void changes.choose(target, brain),
    onAddKey: () => onGoTo('keys'),
  };
  return (
    <>
      {picker.target && (
        <button
          type="button"
          tabIndex={-1}
          aria-label="Close the model list"
          onClick={picker.close}
          className="fixed inset-0 z-7 cursor-default"
        />
      )}
      <Sources models={models} />
      <EachBot {...rows} />
      <EveryBot {...rows} onChooseDefault={changes.chooseDefault} />
      <PlanRunsOut models={models} onChange={changes.choosePlanOut} />
      <OpenModels ollama={models.ollama} found={models.found} server={models.server} changes={changes} />
      {models.claude && <WithoutClaudeCode isOn={models.mode === 'api'} onChange={changes.runOnKey} />}
    </>
  );
}
