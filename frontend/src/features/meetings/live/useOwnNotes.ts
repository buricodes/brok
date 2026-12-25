import { useRef } from 'react';
import type { LiveMeeting } from '@shared/meetings.ts';
import { callBrok } from '@/lib/api.ts';
import { doneSchema } from '@/lib/saving.ts';
import { useKeptState } from '@/lib/useKeptState.ts';
import { useTools } from '../tools.ts';

const SAVE_MS = 500;
const NOTHING = { meeting: '', text: '' };

export function useOwnNotes(live: LiveMeeting) {
  const { keeper } = useTools();
  const [typed, setTyped] = useKeptState('meetings-own-notes', NOTHING);
  const saving = useRef(0);
  const isTyped = typed.meeting === live.id;

  const save = (text: string) => callBrok('meet-set', { pad: text }, doneSchema);

  function saveLater(text: string) {
    if (keeper.read().live?.id === live.id) save(text).catch(() => {});
  }

  return {
    text: isTyped ? typed.text : live.pad,
    type(text: string) {
      setTyped({ meeting: live.id, text });
      clearTimeout(saving.current);
      saving.current = window.setTimeout(() => saveLater(text), SAVE_MS);
    },
    async finish() {
      clearTimeout(saving.current);
      if (isTyped) await save(typed.text);
    },
  };
}
