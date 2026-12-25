import { useEffect, useState } from 'react';
import { secondsAt, type LiveNow } from '../liveKeeper.ts';

const LOOK_EVERY_MS = 500;

export function useLiveSeconds(meeting: LiveNow) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), LOOK_EVERY_MS);
    return () => clearInterval(timer);
  }, []);
  return secondsAt(meeting, now);
}
