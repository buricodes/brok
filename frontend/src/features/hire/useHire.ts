import { useEffect, useState } from 'react';
import {
  addedBotSchema,
  foundHelpersSchema,
  helperIdeasSchema,
  type FoundHelpers,
  type HelperIdeas,
} from '@shared/helpers.ts';
import { callBrok } from '@/lib/api.ts';
import { doneSchema, wordsOf } from '@/lib/saving.ts';

const NO_IDEAS: HelperIdeas = { list: [] };
const SWITCHED_OFF: HelperIdeas = { off: true, list: [] };
const loadIdeas = () => callBrok('helpers-lately', {}, helperIdeasSchema).catch(() => NO_IDEAS);

interface HireOptions {
  onTeamChanged: () => Promise<unknown>;
  onSaid: (message: string) => void;
}

export function useHire({ onTeamChanged, onSaid }: HireOptions) {
  const [found, setFound] = useState<FoundHelpers>();
  const [isThinking, setIsThinking] = useState(false);
  const [adding, setAdding] = useState('');
  const [added, setAdded] = useState<Record<string, string>>({});
  const [ideas, setIdeas] = useState<HelperIdeas>();

  useEffect(() => void loadIdeas().then(setIdeas), []);

  const attempt = (work: () => Promise<void>) => work().catch((problem: unknown) => onSaid(wordsOf(problem)));

  return {
    found,
    isThinking,
    adding,
    added,
    ideas,
    find(text: string) {
      if (isThinking) return;
      setIsThinking(true);
      void attempt(async () =>
        setFound(await callBrok('helpers-suggest', { text }, foundHelpersSchema)),
      ).then(() => setIsThinking(false));
    },
    add(id: string) {
      if (adding) return;
      setAdding(id);
      void attempt(async () => {
        const bot = await callBrok('helpers-add', { id }, addedBotSchema);
        await onTeamChanged();
        setAdded(team => ({ ...team, [id]: bot.id }));
      }).then(() => setAdding(''));
    },
    undo(id: string) {
      void attempt(async () => {
        await callBrok('ready-undo', { id: added[id] }, doneSchema);
        setAdded(team => Object.fromEntries(Object.entries(team).filter(([helper]) => helper !== id)));
        await onTeamChanged();
      });
    },
    refuse(id: string, leave: () => Promise<unknown>) {
      void attempt(async () => {
        await callBrok('helpers-no', { id }, doneSchema);
        await leave();
        setIdeas(now => now && { ...now, list: now.list.filter(helper => helper.id !== id) });
      });
    },
    switchIdeas(isOn: boolean) {
      void attempt(async () => {
        await callBrok('helpers-ideas', { on: isOn }, doneSchema);
        setIdeas(isOn ? undefined : SWITCHED_OFF);
        if (isOn) setIdeas(await loadIdeas());
      });
    },
  };
}
export type Hire = ReturnType<typeof useHire>;
