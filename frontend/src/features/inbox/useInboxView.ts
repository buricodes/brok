import { useEffect, useEffectEvent, useState } from 'react';
import { entriesOf, findEntries, type Entry, type Filter } from './entries.ts';
import { useInbox, useInboxChanges } from './useInbox.ts';

const neighbourOf = (shown: Entry[], id: string) => {
  const place = shown.findIndex(entry => entry.id === id);
  return shown[place + 1] ?? shown[place - 1];
};

export function useInboxView(wanted: string | undefined) {
  const { inbox, isLoaded, team } = useInbox();
  const changes = useInboxChanges();
  const [tab, setTab] = useState<Filter>('all');
  const [botId, setBotId] = useState('');
  const [words, setWords] = useState('');
  const [chosenId, setChosenId] = useState('');
  const entries = entriesOf(inbox);
  const shown = findEntries(entries, { tab, botId, words });
  const chosen = entries.find(({ id }) => id === chosenId);

  function choose(entry: Entry | undefined) {
    setChosenId(entry?.id ?? '');
    if (entry && !entry.read && !entry.need) changes.markOpened(entry.id);
  }

  const openWanted = useEffectEvent(() => {
    const entry = entries.find(({ id }) => id === wanted);
    if (!entry) return;
    setTab(entry.feed ? 'feed' : 'all');
    choose(entry);
  });
  useEffect(() => {
    if (isLoaded && wanted) queueMicrotask(() => openWanted());
  }, [isLoaded, wanted]);

  return {
    isEmpty: !inbox,
    team,
    changes,
    entries,
    shown,
    chosen,
    tab,
    setTab,
    botId,
    toggleBot: (id: string) => setBotId(botId === id ? '' : id),
    words,
    setWords,
    choose,
    chooseId: (id: string) => {
      setChosenId(id);
      changes.markOpened(id);
    },
    close: () => setChosenId(''),
    step(by: number) {
      const place = shown.findIndex(({ id }) => id === chosenId);
      choose(shown[place < 0 ? 0 : Math.max(0, Math.min(shown.length - 1, place + by))]);
    },
    async archive(entry: Entry) {
      const next = neighbourOf(shown, entry.id);
      await changes.remove(entry.id);
      changes.forget(entry.id);
      choose(next);
    },
    async setAside(entry: Entry) {
      const next = neighbourOf(shown, entry.id);
      await changes.judge(entry.id, 'less');
      setChosenId(next?.id ?? '');
    },
  };
}
export type InboxView = ReturnType<typeof useInboxView>;
