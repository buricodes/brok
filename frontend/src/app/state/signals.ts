import type { ComputerNews } from '@/features/computer/index.ts';
import type { MarkUpNews } from '@/features/pictures/index.ts';
import { Signal } from './Signal.ts';

export const computerSignal = new Signal<{ botId: string; news: ComputerNews }>();
export const markUpSignal = new Signal<MarkUpNews>();

export const listenToComputer = (botId: string) => (tell: (news: ComputerNews) => void) =>
  computerSignal.listen(heard => {
    if (heard.botId === botId) tell(heard.news);
  });
