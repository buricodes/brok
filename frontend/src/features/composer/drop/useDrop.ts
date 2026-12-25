import { useEffect, useRef, useState } from 'react';
import type { Desk } from '../Desk.ts';

const QUIET_MS = 900;
const carriesFiles = ({ dataTransfer }: DragEvent) => !!dataTransfer?.types.includes('Files');

export function useDrop(desk: Desk) {
  const [isOver, setIsOver] = useState(false);
  const timer = useRef(0);

  useEffect(() => {
    const { isChatOpen, takeBotFile } = desk.tools;
    function show(isShown: boolean) {
      setIsOver(isShown);
      document.body.classList.toggle('dropping', isShown);
      clearTimeout(timer.current);
      if (isShown) timer.current = window.setTimeout(show, QUIET_MS, false);
    }
    const listening = new AbortController();
    const listen = (
      name: 'dragenter' | 'dragleave' | 'dragover' | 'drop',
      react: (event: DragEvent) => void,
    ) => window.addEventListener(name, react, { signal: listening.signal });
    listen('dragenter', event => {
      if (carriesFiles(event) && isChatOpen()) show(true);
    });
    listen('dragleave', event => {
      if (!event.relatedTarget) show(false);
    });
    listen('dragover', event => {
      event.preventDefault();
      if (!event.dataTransfer || !carriesFiles(event)) return;
      event.dataTransfer.dropEffect = 'copy';
      if (isChatOpen()) show(true);
    });
    listen('drop', event => {
      event.preventDefault();
      show(false);
      if (!event.dataTransfer || takeBotFile([...event.dataTransfer.files])) return;
      if (isChatOpen()) desk.take(event.dataTransfer);
    });
    return () => {
      listening.abort();
      show(false);
    };
  }, [desk]);

  return isOver;
}
