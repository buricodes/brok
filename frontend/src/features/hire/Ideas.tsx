import { WordButton } from '@/components/WordButton.tsx';
import { prefersLessMotion } from '@/lib/prefersLessMotion.ts';
import { HelperRow, type RowActs } from './HelperRow.tsx';
import type { Hire } from './useHire.ts';

const QUIET = 'm-0 max-w-[54ch] py-14 text-pretty text-helper-note';
const LEAVING = { opacity: 0, transform: 'translateX(18px)' };

async function leave(row: Element | null) {
  if (row && !prefersLessMotion())
    await row.animate([{}, LEAVING], { duration: 180, easing: 'ease-out' }).finished;
}

export function Ideas({ hire: { ideas, refuse, switchIdeas }, acts }: { hire: Hire; acts: RowActs }) {
  if (!ideas)
    return (
      <p role="status" className={QUIET}>
        Looking at what you asked lately…
      </p>
    );
  if (ideas.off)
    return (
      <p className={QUIET}>
        Suggestions are off. <WordButton onClick={() => switchIdeas(true)}>Turn them on</WordButton>
      </p>
    );
  return (
    <>
      {ideas.list.map(bot => (
        <HelperRow
          key={bot.id}
          bot={bot}
          title={bot.title}
          text={bot.text}
          acts={acts}
          onRefuse={row => refuse(bot.id, () => leave(row))}
        />
      ))}
      {!ideas.list.length && (
        <p className={QUIET}>
          Nothing for now. Brok suggests someone here when it sees you ask for the same thing again and again.
        </p>
      )}
      <p className="m-0 mt-14 max-w-[66ch] text-pretty text-helper-small text-dim">
        Brok only looks at your chats with Brok for this, at most once a day, and only when you open this
        page.{' '}
        <WordButton size="narrow" onClick={() => switchIdeas(false)}>
          Stop suggesting
        </WordButton>
      </p>
    </>
  );
}
