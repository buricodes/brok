import type { BrainNode } from '@shared/brain.ts';
import { Face } from '@/components/Face.tsx';
import { cn } from '@/lib/cn.ts';
import { faceFillOf } from '@/lib/faces/colors.ts';

interface BotDotProps {
  bot: BrainNode;
  isWorking: boolean;
  isListening: boolean;
  onBox: (id: string, box: HTMLElement | null) => void;
}

export function BotDot({ bot, isWorking, isListening, onBox }: BotDotProps) {
  const look = { id: bot.id, name: bot.name, color: bot.color ?? '', shape: bot.shape ?? '' };
  const mainBot = bot.main ? bot.id : '';
  const glow = isListening
    ? '#ffffff 0%, transparent 68%'
    : `${faceFillOf(look, mainBot)} 0%, transparent 70%`;
  return (
    <div
      ref={box => {
        onBox(bot.id, box);
        return () => onBox(bot.id, null);
      }}
      className="absolute z-2 size-32 -translate-1/2"
    >
      <div
        style={{ background: `radial-gradient(circle, ${glow})` }}
        className={cn(
          'absolute -inset-6 rounded-half',
          isListening ? 'animate-brain-listen opacity-100' : 'opacity-35',
          isWorking && !isListening && 'animate-brain-beat',
        )}
      />
      <div className="absolute inset-3">
        <Face bot={look} mainBot={mainBot} place="brain-" isBusy={isWorking} className="*:scale-125" />
      </div>
      <div className="absolute top-35 left-1/2 -translate-x-1/2 text-tick leading-20 whitespace-nowrap text-text-soft">
        {bot.name}
        {isWorking && <span className="text-green"> · working</span>}
      </div>
    </div>
  );
}
