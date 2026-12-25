import type { WorkingBot } from '@shared/notch.ts';
import { Press } from '../parts/Button.tsx';
import { nth } from '../parts/order.ts';
import { StepTick } from '../parts/StepRow.tsx';
import { useHasChanged } from '../parts/useHasChanged.ts';
import { elapsedSince } from '../parts/times.ts';
import { showBot } from '../state/actions.ts';
import { colorIn } from '../state/bots.ts';
import { useNotch } from '../state/useNotch.ts';
import { WorkScene } from './WorkScene.tsx';

function stepsBefore({ steps, step }: WorkingBot, count: number) {
  if (!count) return [];
  return steps
    .slice(0, -1)
    .filter((each, place, all) => each !== all[place + 1] && each !== step)
    .slice(-count);
}

interface WorkHeroProps {
  bot: WorkingBot;
  place: number;
  doneShown: number;
}

export function WorkHero({ bot, place, doneShown }: WorkHeroProps) {
  const { news, time } = useNotch();
  const { id, name, word, step, startedAt } = bot;
  const isLater = useHasChanged(step);
  const before = stepsBefore(bot, doneShown);
  return (
    <Press
      className="wk-hero in"
      style={nth(place)}
      data-job={id}
      aria-label={`${name} is ${word}. See every step`}
      onPress={() => showBot(id)}
    >
      <span className="wk-title">
        <span>
          {name} is{' '}
          <span className="sf" style={{ color: colorIn(news, bot) }}>
            {word}
          </span>
        </span>
        <time className="num">{elapsedSince(startedAt, time)}</time>
      </span>
      <WorkScene bot={bot} />
      <span key={step} className={isLater ? 'wk-step new' : 'wk-step'} title={step}>
        {step}
      </span>
      {before.length > 0 && (
        <span className="wk-done">
          {before.map(each => (
            <span key={each} className="step done">
              <span className="sd">
                <StepTick />
              </span>
              <span>{each}</span>
            </span>
          ))}
        </span>
      )}
    </Press>
  );
}
