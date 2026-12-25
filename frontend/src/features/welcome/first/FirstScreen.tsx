import { Face } from '@/components/Face.tsx';
import { cn } from '@/lib/cn.ts';
import { finish, goTo } from '../desk/moves.ts';
import { isReady, itemsOf, type WelcomeState } from '../desk/state.ts';
import { Button } from '../parts/Button.tsx';
import { Title } from '../parts/Title.tsx';
import type { ScreenProps } from '../screenProps.ts';
import { ITEM_WORDS } from '../setup/itemWords.ts';
import { crewOf } from '../team/crew.ts';
import { Asks } from './Asks.tsx';

const REPLY = 'grid max-w-welcome-says justify-items-center gap-14 text-welcome-say text-balance text-nav';
const APART_MS = 130;

function CrewLine({ desk, state }: ScreenProps) {
  return (
    <div aria-hidden="true" className="flex h-92 items-end gap-10 max-wide:max-w-full max-wide:gap-4">
      {crewOf(desk.outside).map((bot, place) => (
        <span
          key={bot.id}
          data-in="hop"
          className={cn('grid justify-items-center', state.isSent && 'animate-welcome-bob')}
          style={{ animationDelay: `-${place * APART_MS}ms` }}
        >
          <Face bot={bot} mainBot="" place="ob-" size={place ? 64 : 88} />
        </span>
      ))}
    </div>
  );
}

function headingOf(state: WelcomeState, teamSize: number): [plain: string, serif: string] {
  if (state.isSent) return [teamSize > 1 ? 'They are' : 'Brok is', 'on it.'];
  return isReady(state, 'brain') ? ['Now ask for', 'something.'] : ['Almost', 'there.'];
}

function footOf(state: WelcomeState) {
  if (!isReady(state, 'brain')) return '';
  const left = itemsOf(state).filter(id => !isReady(state, id));
  if (!left.length) return 'Everything is set up.';
  const names = left.map(id => ITEM_WORDS[id].name.toLowerCase()).join(', ');
  return `Still to add when you like: ${names}. You will find this list again in Settings, General.`;
}

function Reply({ desk, state }: ScreenProps) {
  const close = () => void finish(desk);
  if (state.isSent)
    return (
      <div aria-live="polite" data-in="fade" className={REPLY}>
        <p>You can close the window whenever you like: the answer will find you.</p>
        <Button look="primary" isFirstStop onClick={close}>
          Open Brok
        </Button>
      </div>
    );
  const isDownloading = state.welcome.items.brain.job?.state === 'run';
  function setUpBrain() {
    desk.hold({ item: 'brain' });
    void goTo(desk, 'setup');
  }
  return (
    <div data-in="fade" className={REPLY}>
      <p>
        {isDownloading
          ? 'Your model is still getting ready. You can close this and ask Brok as soon as it says Ready.'
          : 'Brok has no way to think yet, so there is no one to answer. That is the one thing left to set up.'}
      </p>
      <Button look="primary" isFirstStop onClick={setUpBrain}>
        Give Brok a way to think
      </Button>
      <Button look="words" onClick={close}>
        Open Brok anyway
      </Button>
    </div>
  );
}

export function FirstScreen({ desk, state }: ScreenProps) {
  const [plain, serif] = headingOf(state, crewOf(desk.outside).length);
  const canAsk = !state.isSent && isReady(state, 'brain');
  return (
    <main className="grid min-h-0 content-center justify-items-center gap-26 px-24 pb-40 text-center low:gap-16">
      <CrewLine desk={desk} state={state} />
      <Title
        size="first"
        lines={[
          <>
            {`${plain} `}
            <em>{serif}</em>
          </>,
        ]}
      />
      {state.welcome.fresh && !state.isSent && (
        <p data-in="fade" className="max-w-460 text-center text-welcome-grow text-balance text-nav">
          Tell Brok what you need. When a job keeps coming back, Brok suggests a Bot for it.
        </p>
      )}
      {canAsk ? <Asks desk={desk} state={state} /> : <Reply desk={desk} state={state} />}
      <p className="max-w-welcome-later text-welcome-later text-balance text-dim">{footOf(state)}</p>
    </main>
  );
}
