import type { TeamPart } from '@shared/postedCards.ts';
import { BotFace } from '@/components/BotFace.tsx';
import { cn } from '@/lib/cn.ts';
import { botIn, type ChatAround } from '../../chat.ts';
import { useChanged } from '../shared/useChanged.ts';
import { doingInWords } from './teamWords.ts';

export function PartLine({ part, around }: { part: TeamPart; around: ChatAround }) {
  const bot = botIn(around, part.bot);
  const words = doingInWords(part);
  const isNews = useChanged(words);
  return (
    <p className="m-0 flex min-h-24 items-center gap-8 text-small text-caption">
      <span title={bot.name} className={cn('flex-none', !part.isWorking && !part.isDone && 'opacity-45')}>
        <BotFace bot={bot} mainBot={around.mainBot} size={20} />
      </span>
      <span className="unseen">{bot.name}: </span>
      <span key={words} className={cn('min-w-0 wrap-anywhere', isNews && 'motion-safe:animate-team-line')}>
        {words}
      </span>
    </p>
  );
}
