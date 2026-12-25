import { Face } from '@/components/Face.tsx';
import type { WelcomeState } from '../desk/state.ts';
import { Title } from '../parts/Title.tsx';
import { BROK } from '../week/Floor.tsx';
import { WEEK_PAGE } from '../week/WeekScreen.tsx';
import { chosenTopics } from '../week/words.ts';

const MOST = 6;
const APART_MS = 170;

export function Seeking({ state }: { state: WelcomeState }) {
  const chosen = chosenTopics(state).slice(0, MOST);
  return (
    <main className={WEEK_PAGE}>
      <Title
        size="found"
        lines={[
          <>
            Let me think who <em>could do that.</em>
          </>,
        ]}
      />
      <div className="mt-56 mb-28 -ml-10 flex flex-wrap gap-12">
        {(chosen.length ? chosen : [BROK]).map((bot, place) => (
          <span
            key={bot.id}
            className="size-112 origin-bottom animate-welcome-bob"
            style={{ animationDelay: `-${place * APART_MS}ms` }}
          >
            <Face bot={bot} mainBot="" place="wk-" />
          </span>
        ))}
      </div>
      <p role="status" className="text-nav">
        This takes a few seconds.
      </p>
    </main>
  );
}
