import type { ReactNode } from 'react';
import { cn } from '@/lib/cn.ts';
import { Tick } from '../parts/Tick.tsx';
import type { ScreenProps } from '../screenProps.ts';
import { placeTip } from './moves.ts';
import type { TourStop } from './stops.ts';

function Bubble({ isUser, children }: { isUser?: boolean; children: ReactNode }) {
  return (
    <p
      className={cn(
        'max-w-welcome-bubble rounded-bubble px-15 py-9',
        isUser ? 'justify-self-end bg-fill-strong' : 'justify-self-start bg-example',
      )}
    >
      {children}
    </p>
  );
}

function SharedOutWork() {
  return (
    <div data-tour="shared-out" className="grid gap-10 justify-self-start max-spread:max-w-230">
      <span className="flex items-center gap-9 text-welcome-tab text-dim">
        <Tick className="size-15" />
        <b className="font-medium text-drawing">2 steps</b> asking Nova and Atlas
      </span>
      <div>
        <Bubble>
          Congratulations. I have split it up:
          <br />
          Nova is finding places to share the news.
          <br />
          Atlas is checking what similar shops charge.
        </Bubble>
      </div>
    </div>
  );
}

export function Example({ desk, state, stop }: ScreenProps & { stop: TourStop }) {
  if (stop.isNotch && !state.notch)
    return (
      <img
        data-tour="notch"
        src="/brok/app/notch-picture"
        alt="The notch panel, open at the top of a Mac, with two Bots at work"
        onLoad={() => placeTip(desk, true)}
        className="absolute top-0 left-1/2 block w-welcome-notch -translate-x-1/2 rounded-b-message"
      />
    );
  const { chat } = state.placing;
  if (!stop.isExample || !chat) return null;
  return (
    <div
      style={{ left: chat.left, top: chat.top, width: chat.width, height: chat.height }}
      className="absolute grid content-start gap-14 overflow-hidden bg-page px-[6%] pt-70 pb-20 max-spread:px-[4%]"
    >
      <span className="justify-self-center text-welcome-state text-dim">An example</span>
      <Bubble isUser>I am launching my pottery shop on Friday. Can the team help me get ready?</Bubble>
      <SharedOutWork />
      <Bubble>Atlas is back: most similar shops charge £24 to £38 for a mug, so your £28 fits well.</Bubble>
    </div>
  );
}
