import type { BotSkill } from '@shared/sidePanel.ts';
import { cn } from '@/lib/cn.ts';
import { OPEN_HINT, PathButton } from '../PathButton.tsx';

interface SkillsProps {
  skills: BotSkill[];
  agentId: string;
  onRead: (skillId: string) => void;
  onProblem: (problem: string) => void;
}

const ACTION = cn(
  'message-action-motion h-26 rounded-pill px-9 text-label leading-22 text-text-soft',
  'hover:bg-fill hover:text-text active:transform-[scale(.97)]',
);

export function Skills({ skills, agentId, onRead, onProblem }: SkillsProps) {
  if (!skills.length) return null;
  return (
    <div className="mb-22">
      <div className="mb-6 ml-4 text-label leading-22 text-text-quiet">Skills</div>
      {skills.map(({ id, name, description, path, earlier }) => (
        <div
          key={id}
          data-bot-skill={id}
          className="mb-6 flex items-center gap-12 rounded-panel bg-raised px-14 py-10"
        >
          <div className="min-w-0 flex-1">
            <b className="block text-control leading-22 font-medium">{name}</b>
            <small className="block text-panel-state text-text-quiet">{description}</small>
            <span className="mt-6 -ml-8 flex gap-4">
              <PathButton
                path={path}
                agentId={agentId}
                title={OPEN_HINT}
                onProblem={onProblem}
                className={ACTION}
              >
                Open
              </PathButton>
              <button type="button" onClick={() => onRead(id)} className={ACTION}>
                {earlier ? 'What changed' : 'Read it'}
              </button>
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}
