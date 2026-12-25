import type { ReadyBot } from '@shared/botFile.ts';
import { Face } from '@/components/Face.tsx';
import { cn } from '@/lib/cn.ts';

interface ReadyListProps {
  bots: ReadyBot[];
  chosenId: string;
  onChoose: (id: string) => void;
}

export function ReadyList({ bots, chosenId, onChoose }: ReadyListProps) {
  return (
    <div>
      {bots.map(bot => {
        const isChosen = bot.id === chosenId;
        return (
          <button
            key={bot.id}
            type="button"
            aria-pressed={isChosen}
            onClick={() => onChoose(bot.id)}
            className="group/ready grid min-h-66 w-full grid-cols-[44px_minmax(0,1fr)] items-center gap-14 border-b border-rule py-8 text-start text-control leading-[inherit] motion-safe:animate-lift-row"
          >
            <span
              className={cn(
                'ready-face-motion block size-40',
                isChosen
                  ? 'scale-115 opacity-100'
                  : 'opacity-72 group-hover/ready:scale-110 group-hover/ready:opacity-100',
              )}
            >
              <Face bot={{ ...bot, id: `bl${bot.id}` }} mainBot="" className="*:scale-114" />
            </span>
            <span>
              <b
                className={cn(
                  'block font-strong transition-[color] duration-160 ease-[ease]',
                  isChosen && 'text-pink-soft',
                )}
              >
                {bot.name}
              </b>
              <small className="block text-note text-dim">{bot.purpose}</small>
            </span>
          </button>
        );
      })}
    </div>
  );
}
