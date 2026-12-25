import type { AppTool, Rule } from '@shared/apps.ts';
import { Face } from '@/components/Face.tsx';
import { cn } from '@/lib/cn.ts';
import type { TeamMember } from '@/lib/team.ts';
import { COLUMNS, THREE_STOPS } from './RuleGroup.tsx';
import { STOPS } from './stops.ts';

const FACE_LOOKS: Record<Rule, string> = {
  always: 'rotate-[-6deg]',
  ask: '',
  never: '[filter:grayscale(1)_brightness(0.62)]',
};

interface RuleRowProps {
  tool: AppTool;
  rule: Rule;
  bot: TeamMember;
  mainBot: string;
  onChange: (rule: Rule) => void;
}

export function RuleRow({ tool, rule, bot, mainBot, onChange }: RuleRowProps) {
  const place = STOPS.findIndex(stop => stop.rule === rule);
  return (
    <div
      className={`${COLUMNS} relative min-h-60 animate-rule-enter items-center border-b border-hairline py-6`}
    >
      <div
        className={cn(
          'min-w-0 transition-opacity duration-220 ease-[ease]',
          rule === 'never' && 'opacity-62',
        )}
      >
        <b className="block text-option font-medium wrap-anywhere">
          {tool.name}
          {tool.fresh && <i className="ms-8 text-[12px] text-pink-soft not-italic">New</i>}
        </b>
        {tool.about && <span className="line-clamp-2 text-note wrap-anywhere text-dim">{tool.about}</span>}
      </div>
      <div
        role="group"
        aria-label={tool.name}
        className={cn(
          THREE_STOPS,
          'relative h-44 items-center [direction:ltr]',
          'before:absolute before:inset-x-[calc(var(--stop)/2)] before:top-21 before:h-2 before:rounded-line before:bg-connector',
        )}
      >
        <span
          aria-hidden="true"
          style={{ transform: `translateX(calc(${place} * var(--stop)))` }}
          className="pointer-events-none absolute start-[calc(var(--stop)/2-16px)] top-6 z-1 size-32 transition-transform duration-420 ease-glide"
        >
          <span className={cn('rule-face-motion block', FACE_LOOKS[rule])}>
            <Face bot={bot} mainBot={mainBot} size={32} />
          </span>
        </span>
        {STOPS.map(stop => (
          <button
            key={stop.rule}
            type="button"
            aria-pressed={stop.rule === rule}
            aria-label={stop.label}
            title={stop.label}
            onClick={() => onChange(stop.rule)}
            className="relative grid h-44 place-items-center rounded-row after:rule-stop-motion after:size-8 after:rounded-half after:bg-stop hover:after:scale-160 hover:after:bg-text"
          />
        ))}
      </div>
    </div>
  );
}
