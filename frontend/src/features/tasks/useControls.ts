import { useEffectEvent, useLayoutEffect } from 'react';
import { newTask } from './view.ts';

export interface TasksControls {
  refresh: () => Promise<void>;
  openTask: (id: string) => void;
  closeTask: (id: string) => Promise<void>;
  finish: (id: string) => void;
}
export function useControls(controls: TasksControls, onReady: (controls: TasksControls | null) => void) {
  const announce = useEffectEvent(() => {
    onReady(controls);
    void controls.refresh();
  });
  const leave = useEffectEvent(() => {
    onReady(null);
    newTask.stopTyping();
  });
  useLayoutEffect(() => {
    announce();
    return () => leave();
  }, []);
}
