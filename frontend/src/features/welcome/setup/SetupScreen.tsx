import { useLayoutEffect, useRef } from 'react';
import { Button } from '../parts/Button.tsx';
import { drawScene } from '../parts/motion.ts';
import { Title } from '../parts/Title.tsx';
import { finish, goTo } from '../desk/moves.ts';
import { firstUnready, isReady, itemsOf } from '../desk/state.ts';
import type { ScreenProps } from '../screenProps.ts';
import { setUpEverything } from './actions.ts';
import { ItemPane } from './ItemPane.tsx';
import { ItemRow } from './ItemRow.tsx';

function Foot({ desk, state }: ScreenProps) {
  const { isOnlyItem, isSettingUpAll } = state;
  const lookRound = () => void goTo(desk, 'tour');
  if (!firstUnready(state))
    return isOnlyItem ? (
      <Button look="primary" onClick={() => void finish(desk)}>
        Done
      </Button>
    ) : (
      <Button look="primary" onClick={lookRound}>
        Look round
      </Button>
    );
  return (
    <>
      <Button look="primary" disabled={isSettingUpAll} onClick={() => setUpEverything(desk)}>
        {isSettingUpAll ? 'Setting up, one by one' : 'Set up everything'}
      </Button>
      {isOnlyItem ? (
        <Button look="words" onClick={() => void finish(desk)}>
          Done for now
        </Button>
      ) : (
        <Button look="words" onClick={lookRound}>
          {isReady(state, 'brain') ? 'Carry on without the rest' : 'I will do this later'}
        </Button>
      )}
    </>
  );
}

export function SetupScreen({ desk, state }: ScreenProps) {
  const root = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (state.scenes && root.current) drawScene(root.current);
  }, [state.scenes]);
  return (
    <main
      ref={root}
      className="mx-auto grid w-full max-w-welcome grid-cols-[minmax(0,1.02fr)_minmax(0,1fr)] items-start gap-[clamp(28px,5vw,76px)] px-32 pt-20 pb-28 max-spread:gap-28 max-spread:px-24 max-wide:grid-cols-[minmax(0,1fr)]"
    >
      <section>
        <Title
          size="setup"
          lines={[
            <>
              What your team <em>needs</em>
            </>,
          ]}
        />
        <p data-in="fade" className="mt-12 max-w-welcome-sub text-nav">
          Only the first one is a must. Each of the others teaches your Bots something new, and you can add
          them any time.
        </p>
        <div className="mt-22 border-t border-track-soft low:mt-14">
          {itemsOf(state).map(id => (
            <ItemRow key={id} id={id} desk={desk} state={state} />
          ))}
        </div>
        <div className="mt-22 flex flex-wrap items-center gap-10">
          <Foot desk={desk} state={state} />
        </div>
      </section>
      <ItemPane desk={desk} state={state} />
    </main>
  );
}
