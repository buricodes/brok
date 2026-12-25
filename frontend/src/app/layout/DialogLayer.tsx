import { useEffect, useRef } from 'react';
import { cn } from '@/lib/cn.ts';
import { useStore } from '@/lib/Store.ts';
import { Part } from '../Part.tsx';
import { dialogStore } from '../state/dialog.ts';

export function DialogLayer() {
  const { name, content, opening, isOpen } = useStore(dialogStore);
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!isOpen) layer.current?.querySelector('video')?.pause();
  }, [isOpen]);
  return (
    <div
      ref={layer}
      id="modal"
      onClick={event => {
        if (event.target === event.currentTarget) dialogStore.close();
      }}
      className={cn('dialog-layer', isOpen && 'dialog-shown', name === 'settings' && 'dialog-soft')}
    >
      <Part key={opening} name="The dialog">
        {content}
      </Part>
    </div>
  );
}
