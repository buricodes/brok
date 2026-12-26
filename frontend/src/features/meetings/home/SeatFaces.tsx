import type { TodayMeeting } from '@shared/meetings.ts';
import { BotFace } from '@/components/BotFace.tsx';
import { useTools } from '../tools.ts';

const MOST_SHOWN = 5;
const SEAT = 'seat grid h-26 min-w-26 flex-none place-items-center rounded-full';
const LETTER = `${SEAT} bg-raised text-label font-semibold text-muted`;
const WORD = `${LETTER} px-8`;

const initialOf = (name: string) => ([...name.trim()][0] ?? '?').toUpperCase();

export function SeatFaces({ meeting: { who, seat } }: { meeting: TodayMeeting }) {
  const { bots, mainBot } = useTools();
  const lead = bots.find(({ id }) => id === mainBot);
  const more = who.length - MOST_SHOWN;
  return (
    <span aria-hidden="true" className="flex flex-none -space-x-6">
      {who.slice(0, MOST_SHOWN).map((name, place) => (
        <span key={place} title={name} className={LETTER}>
          {initialOf(name)}
        </span>
      ))}
      {more > 0 && <span className={WORD}>+{more}</span>}
      {seat !== 'away' && <span className={WORD}>You</span>}
      {seat !== 'me' && lead && (
        <span className={`${SEAT} bg-page`}>
          <BotFace bot={lead} mainBot={mainBot} size={26} />
        </span>
      )}
    </span>
  );
}
