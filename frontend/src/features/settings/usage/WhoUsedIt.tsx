import type { DayOfWork, Work } from '@shared/usage.ts';
import { SegmentedControl } from '@/components/SegmentedControl.tsx';
import { cn } from '@/lib/cn.ts';
import { useKeptState } from '@/lib/useKeptState.ts';
import { SettingsSection } from '../SettingsSection.tsx';
import { botNamed } from './botNamed.ts';
import { DayChart } from './DayChart.tsx';
import { FacePack, type Ranked } from './FacePack.tsx';
import { dayAndMonth, dollars, percent } from './format.ts';
import { RoutineShare } from './RoutineShare.tsx';
import { busiestDay, summarise } from './workSummary.ts';

const PERIODS = [7, 30, 90].map(days => ({ value: days, label: `${days} days` }));

interface WhoUsedItProps {
  work: Work;
  onGoTo: (page: string) => void;
}

export function WhoUsedIt({ work, onGoTo }: WhoUsedItProps) {
  const [period, setPeriod] = useKeptState('usage.period', 30);
  const [asked, setAsked] = useKeptState('usage.bot', '');
  const days = work.days.slice(-period);
  const { all, ranking, runs, sources } = summarise(days);
  const chosen = ranking.find(({ id }) => id === asked) ?? ranking[0];
  return (
    <>
      <SettingsSection
        title="Who used it"
        description="Choose a Bot to bring it to the middle and see its work."
        control={<SegmentedControl label="Period" options={PERIODS} value={period} onChange={setPeriod} />}
      >
        {!all || !chosen ? (
          <p className="mt-18 max-w-section text-detail text-pretty text-dim">No work in this time.</p>
        ) : (
          <>
            <div className="mt-12 grid items-center roomy:grid-cols-[330px_minmax(0,1fr)] gap-28">
              <FacePack work={work} ranking={ranking} all={all} chosen={chosen.id} onChoose={setAsked} />
              <Ranking work={work} ranking={ranking} all={all} chosen={chosen.id} onChoose={setAsked} />
            </div>
            <Facts work={work} days={days} chosen={chosen} all={all} runs={runs[chosen.id] ?? 0} />
            <DayChart days={days} bot={botNamed(work, chosen.id)} />
          </>
        )}
      </SettingsSection>
      {all > 0 && <RoutineShare sources={sources} all={all} onGoTo={onGoTo} />}
    </>
  );
}

interface RankingProps {
  work: Work;
  ranking: Ranked[];
  all: number;
  chosen: string;
  onChoose: (id: string) => void;
}

function Ranking({ work, ranking, all, chosen, onChoose }: RankingProps) {
  const most = ranking[0]?.amount ?? 1;
  return (
    <div>
      {ranking.map(({ id, amount }) => (
        <button
          key={id}
          type="button"
          aria-pressed={id === chosen}
          onClick={() => onChoose(id)}
          className={cn(
            '-mx-8 grid h-38 w-[calc(100%+16px)] grid-cols-[62px_minmax(0,1fr)_42px_58px] items-center gap-10',
            'rounded-field px-8 transition-colors duration-120 hover:bg-chip-hover',
            id === chosen && 'bg-chip',
          )}
        >
          <span className="truncate">{botNamed(work, id).name}</span>
          <span>
            <span
              className={cn('bar-motion block h-8 rounded-e-bar', id === chosen ? 'bg-pink-mid' : 'bg-bar')}
              style={{ width: `${Math.max(0.6, (amount / most) * 100).toFixed(1)}%` }}
            />
          </span>
          <span className="text-end tabular-nums">{percent((amount / all) * 100)}</span>
          <span className="text-end text-dim tabular-nums">{dollars(amount)}</span>
        </button>
      ))}
    </div>
  );
}

interface FactsProps {
  work: Work;
  days: DayOfWork[];
  chosen: Ranked;
  all: number;
  runs: number;
}

function Facts({ work, days, chosen: { id, amount }, all, runs }: FactsProps) {
  const { worked, best } = busiestDay(days, id);
  const facts = [
    { value: botNamed(work, id).name, text: `${percent((amount / all) * 100)} of all work` },
    { value: dollars(amount), text: "at Claude's API prices" },
    { value: dollars(amount / worked), text: 'on a day it works' },
    { value: best ? dayAndMonth(best.day) : '', text: `busiest day, ${dollars(best?.bots[id] ?? 0)}` },
    { value: String(runs), text: 'times it worked' },
  ];
  return (
    <div className="mt-22 flex flex-wrap gap-x-28 gap-y-14 tabular-nums">
      {facts.map(({ value, text }) => (
        <div key={text}>
          <b className="block text-figure font-semibold tracking-figure">{value}</b>
          <span className="text-action leading-20 text-dim">{text}</span>
        </div>
      ))}
    </div>
  );
}
