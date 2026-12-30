import { useEffect, useState, type PropsWithChildren } from 'react';
import { ScreenReaderStatus } from '../ScreenReaderStatus.tsx';
import { useTryAgain } from './useTryAgain.ts';

const LATE_MS = 5000;

interface WaitingProps extends PropsWithChildren {
  what: string;
  onTryAgain?: () => unknown;
}

export function Waiting({ what, onTryAgain, children }: WaitingProps) {
  const tryAgain = useTryAgain();
  const [tries, setTries] = useState(0);
  function ask() {
    setTries(tries + 1);
    void (onTryAgain ?? tryAgain)();
  }
  return (
    <>
      <ScreenReaderStatus>{`Getting ${what}`}</ScreenReaderStatus>
      <Shapes>{children}</Shapes>
      <LateNote key={tries} what={what} onTryAgain={ask} />
    </>
  );
}

export const Shapes = ({ children }: PropsWithChildren) => (
  <div aria-hidden="true" data-waiting>
    {children}
  </div>
);

function LateNote({ what, onTryAgain }: { what: string; onTryAgain: () => void }) {
  const [isLate, setIsLate] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setIsLate(true), LATE_MS);
    return () => clearTimeout(timer);
  }, []);
  if (!isLate) return null;
  return (
    <div
      role="status"
      className="sticky bottom-24 z-2 mx-auto mt-24 flex w-fit animate-late items-center gap-12 rounded-row bg-tip py-8 ps-16 pe-8 text-note text-text motion-reduce:animate-none"
    >
      {`Still getting ${what}`}
      <TryAgainButton onPress={onTryAgain} />
    </div>
  );
}

export const TryAgainButton = ({ onPress }: { onPress: () => void }) => (
  <button
    type="button"
    onClick={onPress}
    className="press-motion min-h-30 flex-none rounded-button bg-text px-12 text-note font-medium text-page hover:bg-brightest active:scale-96"
  >
    Try again
  </button>
);
