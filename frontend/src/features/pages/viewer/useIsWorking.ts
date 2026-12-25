import { useEffect, useEffectEvent } from 'react';

export function useIsWorking(botId: string, workingBots: string[], onRest: () => void) {
  const isWorking = workingBots.includes(botId);
  const rest = useEffectEvent(() => {
    if (!isWorking) onRest();
  });
  useEffect(() => rest(), [workingBots]);
  return isWorking;
}
