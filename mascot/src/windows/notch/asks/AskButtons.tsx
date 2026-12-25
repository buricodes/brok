import type { PendingItem } from '@shared/notch.ts';
import { Button, MainButton } from '../parts/Button.tsx';
import { askLater, isYesOrNo, openAsk, pressAnswer } from './asks.ts';

export function AskButtons({ item }: { item: PendingItem }) {
  if (!isYesOrNo(item))
    return (
      <>
        <MainButton onPress={() => openAsk(item)}>Open</MainButton>
        <Button onPress={askLater}>Later</Button>
      </>
    );
  const isMemory = item.kind === 'memory';
  return (
    <>
      <MainButton onPress={() => pressAnswer(item, true)}>{isMemory ? 'Keep' : 'Allow'}</MainButton>
      <Button onPress={() => pressAnswer(item, false)}>{isMemory ? 'Discard' : 'Deny'}</Button>
    </>
  );
}
