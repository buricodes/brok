import { Face } from '@/components/Face.tsx';
import { cn } from '@/lib/cn.ts';
import { tellMac, type SentShown } from '../bridge.ts';
import { DoneTick } from '../DoneTick.tsx';
import { usePlace } from '../usePlace.ts';
import { useStay } from '../useStay.ts';

const SHOWN_MS = 5000;

interface SentPillProps {
  sent: SentShown;
  isLeaving: boolean;
  onLeave: () => void;
}

export function SentPill({ sent: { bot, messageId, busy, at, view }, isLeaving, onLeave }: SentPillProps) {
  const { box, content } = usePlace<HTMLDivElement>(at);
  const hover = useStay(view, SHOWN_MS, onLeave);
  return (
    <div ref={box} className="anywhere">
      <div ref={content} role="status" className={cn('pill done sentpill', isLeaving && 'leave')} {...hover}>
        <span className="f">
          <Face bot={bot} mainBot={bot.main ? bot.id : ''} size={26} isStill />
          <DoneTick />
        </span>
        <span className="say">
          {bot.name} {busy ? 'reads it next' : 'has it'}
        </span>
        <button type="button" onClick={() => tellMac('sendOpen', { botId: bot.id, messageId })}>
          Open chat
        </button>
      </div>
    </div>
  );
}
