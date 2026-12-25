import type { BotLook } from '@shared/usage.ts';
import { Button } from '@/components/Button.tsx';
import { LighterSteps } from './LighterSteps.tsx';
import { TipCard } from './TipCard.tsx';
import { contentOf, type Tip } from './tipContent.ts';
import { TrialResult } from './TrialResult.tsx';
import type { SavingsAction } from './useSavings.ts';

interface SavingTipProps {
  tip: Tip;
  bot: BotLook;
  mainBot: string;
  isBusy: boolean;
  onPress: (action: SavingsAction) => void;
  isReading: boolean;
  onRead: () => void;
}

function detailsOf(tip: Tip, bot: BotLook, isReading: boolean) {
  if (tip.kind !== 'light') return undefined;
  if (tip.status === 'ask') return <LighterSteps name={bot.name} />;
  if (tip.status === 'ready') return <TrialResult tip={tip} isReading={isReading} />;
  return undefined;
}

export function SavingTip({ tip, bot, mainBot, isBusy, onPress, isReading, onRead }: SavingTipProps) {
  const { buttons, ...words } = contentOf(tip, bot.name);
  const hasReports = tip.kind === 'light' && tip.status === 'ready';
  return (
    <TipCard {...words} bot={bot} mainBot={mainBot} details={detailsOf(tip, bot, isReading)}>
      {buttons?.map(({ action, label, isMain }) => (
        <Button
          key={action}
          look={isMain ? 'primary' : 'plain'}
          disabled={isBusy}
          onClick={() => onPress(action)}
        >
          {label}
        </Button>
      ))}
      {hasReports && (
        <Button disabled={isBusy} onClick={onRead}>
          {isReading ? 'Hide the reports' : 'Compare the reports'}
        </Button>
      )}
    </TipCard>
  );
}
