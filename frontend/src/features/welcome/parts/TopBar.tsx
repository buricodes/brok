import { cn } from '@/lib/cn.ts';
import type { Desk } from '../desk/Desk.ts';
import { finish, goBack, skip } from '../desk/moves.ts';
import { homeOf, showsFirstJobs, type WelcomeState } from '../desk/state.ts';

const BUTTON =
  'absolute top-8 flex h-36 items-center gap-6 rounded-big px-12 text-welcome-tab text-dim transition-colors duration-160 hover:bg-text/6 hover:text-text';

function mayGoBack(state: WelcomeState) {
  const { screen, isOnlyItem, isSent } = state;
  if (isOnlyItem || isSent || screen === homeOf(state)) return false;
  return screen !== 'first' || !showsFirstJobs(state);
}

export function TopBar({ desk, state }: { desk: Desk; state: WelcomeState }) {
  const hasLights = state.welcome.mac && desk.outside.hasLights;
  return (
    <div className="relative z-5 flex h-52 items-center welcome-drag">
      {mayGoBack(state) && (
        <button
          type="button"
          onClick={() => void goBack(desk)}
          className={cn(BUTTON, hasLights ? 'left-84' : 'left-12')}
        >
          <svg
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="size-14"
          >
            <path d="M10 3L5 8l5 5" />
          </svg>
          Back
        </button>
      )}
      {state.isOnlyItem ? (
        <button type="button" onClick={() => void finish(desk)} className={cn(BUTTON, 'right-12')}>
          Close
        </button>
      ) : (
        state.screen !== 'first' && (
          <button type="button" onClick={() => skip(desk)} className={cn(BUTTON, 'right-12')}>
            Skip
          </button>
        )
      )}
    </div>
  );
}
