import type { ReactNode } from 'react';
import { SoftButton } from '@/components/SoftButton.tsx';
import { TeamFace } from '@/components/TeamFace.tsx';
import type { SideActions, SideBot, SideContent } from '../sidePanel.ts';

interface ScreenProps {
  name: string;
  children: ReactNode;
}

const Screen = ({ name, children }: ScreenProps) => (
  <>
    <div className="aspect-16/10 overflow-hidden rounded-panel border border-transparent bg-raised shadow-bot-screen">
      {children}
    </div>
    <div className="mt-10 text-center text-label leading-22 text-text-faint">{`${name}'s screen`}</div>
  </>
);

const Middle = ({ children }: { children: ReactNode }) => (
  <div className="flex h-full flex-col items-center justify-center gap-8 px-24 text-center text-detail leading-22 text-text-faint">
    {children}
  </div>
);

export const WakingScreen = ({ bot, mainBot }: { bot: SideBot; mainBot: string }) => (
  <Screen name={bot.name}>
    <Middle>
      <div className="sleepy-face size-32 flex-none">
        <TeamFace mate={bot} mainBot={mainBot} size={32} />
      </div>
      <span>Waking up…</span>
    </Middle>
  </Screen>
);

type BotScreenProps = Pick<SideActions, 'onTakeOver' | 'onStartFresh'> & {
  view: Extract<SideContent, { tab: 'computer' }>;
};

export function BotScreen({ view, onTakeOver, onStartFresh }: BotScreenProps) {
  const { bot, address, problem } = view;
  if (!address)
    return (
      <Screen name={bot.name}>
        <Middle>
          <span>{problem || noComputerWords(bot.name)}</span>
        </Middle>
      </Screen>
    );
  return (
    <>
      <Screen name={bot.name}>
        <iframe
          title={`${bot.name}'s screen`}
          src={`${address}&view_only=1`}
          tabIndex={-1}
          className="block size-full border-0 bg-black"
        />
      </Screen>
      <div className="mt-12 flex justify-center gap-8">
        <SoftButton look="primary" onClick={onTakeOver}>
          Take over
        </SoftButton>
        <SoftButton onClick={onStartFresh}>Start fresh</SoftButton>
      </div>
    </>
  );
}

const noComputerWords = (name: string) =>
  `${name} works directly on your computer. Start Docker Desktop to give each Bot its own computer.`;
