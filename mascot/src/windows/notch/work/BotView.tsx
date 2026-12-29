import { Button, IconButton, MainButton } from '../parts/Button.tsx';
import { BackIcon } from '../parts/icons.tsx';
import { NotchFace } from '../parts/NotchFace.tsx';
import { nth } from '../parts/order.ts';
import { Steps } from '../parts/StepRow.tsx';
import { elapsedSince } from '../parts/times.ts';
import { openApp, showBot } from '../state/actions.ts';
import { colorIn } from '../state/bots.ts';
import { useNotch } from '../state/useNotch.ts';
import { stopJob } from './stopJob.ts';
import { WorkScene } from './WorkScene.tsx';

export function BotView() {
  const { news, botView, time } = useNotch();
  const bot = news.working.find(({ id }) => id === botView);
  if (!bot) return null;
  const { id, name, word, step, steps, startedAt } = bot;
  const color = colorIn(news, bot);
  return (
    <>
      <div className="ears">
        <span className="ear gap-8">
          <IconButton title="Back" onPress={() => showBot(null)}>
            <BackIcon />
          </IconButton>
          <NotchFace bot={bot} size={20} mood="working" className="bob" />
          {name}
        </span>
        <span className="ear gap-10 font-medium text-soft">
          <span className="num">{elapsedSince(startedAt, time)}</span>
          <Button className="stop" onPress={() => stopJob(id)}>
            Stop
          </Button>
        </span>
      </div>
      <div className="body flex flex-col gap-12 px-20 pt-10 pb-18">
        <div className="in text-24 leading-tight font-semibold tracking-[-0.022em]" style={nth(0)}>
          {name} is{' '}
          <span className="sf text-28" style={{ color }}>
            {word}
          </span>
        </div>
        <div className="in" style={nth(1)}>
          <WorkScene bot={bot} />
        </div>
        <div className="in flex flex-col gap-7" style={nth(1)}>
          <Steps steps={steps.length ? steps : [step]} color={color} />
        </div>
        <div className="in mt-4 flex gap-8" style={nth(2)}>
          <MainButton onPress={() => openApp({ bot: id })}>Open chat</MainButton>
          <Button onPress={() => openApp({ takeover: id })}>Watch its screen</Button>
        </div>
      </div>
    </>
  );
}
