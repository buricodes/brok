import { useEffect } from 'react';
import type { AnywhereDesk } from './AnywhereDesk.ts';

export function useDeskEvents(desk: AnywhereDesk) {
  useEffect(() => {
    window.anywhere.on(desk.hear);
    const onKey = ({ key }: KeyboardEvent) => {
      if (key === 'Escape') desk.leavePanel();
    };
    const onPress = ({ target }: PointerEvent) => {
      if (!(target instanceof Element)) return;
      if (desk.isCardOpen && !target.closest('.sendcard')) desk.closeCard();
      else if (!target.closest('.panel')) desk.leavePanel();
    };
    addEventListener('keydown', onKey);
    addEventListener('pointerdown', onPress);
    return () => {
      removeEventListener('keydown', onKey);
      removeEventListener('pointerdown', onPress);
    };
  }, [desk]);
}
