import { allRoutines } from '../repository.ts';
import { forgetWritingChat, isUnderWay } from './repository.ts';

export function endInterruptedTrials() {
  for (const routine of allRoutines()) {
    if (!isUnderWay(routine)) continue;
    routine.lighter = {
      ...routine.lighter,
      status: 'failed',
      why: 'Brok was restarted in the middle of it.',
    };
    forgetWritingChat(routine);
  }
}
