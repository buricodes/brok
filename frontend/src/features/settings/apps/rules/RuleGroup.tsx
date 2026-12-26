import type { AppTool, Rule } from '@shared/apps.ts';
import type { TeamMember } from '@/lib/team.ts';
import { RuleRow } from './RuleRow.tsx';
import { STOPS } from './stops.ts';

interface RuleGroupProps {
  title: string;
  tools: AppTool[];
  rules: Record<string, Rule>;
  bot: TeamMember;
  mainBot: string;
  onChange: (tools: string[], rule: Rule) => void;
}

export const COLUMNS = 'grid grid-cols-[minmax(0,1fr)_calc(3*var(--stop))] gap-16 max-[701px]:gap-10';
export const THREE_STOPS = 'grid grid-cols-[repeat(3,var(--stop))]';

export function RuleGroup({ title, tools, rules, bot, mainBot, onChange }: RuleGroupProps) {
  if (!tools.length) return null;
  const everyTool = tools.map(tool => tool.id);
  return (
    <section>
      <div className={`${COLUMNS} sticky -top-1 z-2 mt-26 items-end border-b border-rule bg-page pt-6`}>
        <h3 className="pb-7 text-control font-semibold">{title}</h3>
        <div className={THREE_STOPS}>
          {STOPS.map(({ rule, label }) => (
            <button
              key={rule}
              type="button"
              aria-label={`${label} for all of: ${title}`}
              onClick={() => onChange(everyTool, rule)}
              className="min-h-34 rounded-segment text-action leading-20 font-medium text-dim transition-colors duration-120 hover:text-brightest"
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      {tools.map(tool => (
        <RuleRow
          key={tool.id}
          tool={tool}
          rule={rules[tool.id] ?? 'ask'}
          bot={bot}
          mainBot={mainBot}
          onChange={rule => onChange([tool.id], rule)}
        />
      ))}
    </section>
  );
}
