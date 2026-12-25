import type { Work } from '@shared/usage.ts';
import { ProblemNote } from '@/components/ProblemNote.tsx';
import { useKeptState } from '@/lib/useKeptState.ts';
import { SettingsSection } from '../../SettingsSection.tsx';
import { botNamed } from '../botNamed.ts';
import { SavingTip } from './SavingTip.tsx';
import { SharesBar } from './SharesBar.tsx';
import { useSavings } from './useSavings.ts';

const WITH_TIPS = 'Worked out from past runs, without AI. Nothing changes until you say so.';
const WITHOUT_TIPS = 'Nothing stands out right now. Brok keeps looking.';

export function WaysToSave({ work }: { work?: Work }) {
  const { savings, problem, fault, busyId, act } = useSavings();
  const [reading, setReading] = useKeptState('savings.reading', '');
  if (!savings) return problem ? <ProblemNote message={problem} /> : null;
  const { parts, tips } = savings;
  if (!parts.length) return null;
  return (
    <div>
      <SettingsSection title="Where it goes" description="All work of your Bots in the last 14 days.">
        <SharesBar parts={parts} />
      </SettingsSection>
      <SettingsSection title="Ways to save" description={tips.length ? WITH_TIPS : WITHOUT_TIPS}>
        {fault && (
          <p role="alert" className="mt-2 max-w-section text-detail text-pretty text-dim">
            {fault}
          </p>
        )}
        <div>
          {tips.map(tip => (
            <SavingTip
              key={`${tip.kind}-${tip.id}`}
              tip={tip}
              bot={botNamed(work, tip.bot, 'A Bot')}
              mainBot={work?.main ?? ''}
              isBusy={busyId === tip.id}
              onPress={action => act(action, tip.id)}
              isReading={reading === tip.id}
              onRead={() => setReading(reading === tip.id ? '' : tip.id)}
            />
          ))}
        </div>
      </SettingsSection>
    </div>
  );
}
