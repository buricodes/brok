import { useState } from 'react';
import type { PluginChanges } from '../usePlugins.ts';
import type { PopularServer } from './popular.ts';

interface NeededKeys {
  server: string;
  names: string[];
}

export function useNewServer(addServer: PluginChanges['addServer']) {
  const [text, setText] = useState('');
  const [needed, setNeeded] = useState<NeededKeys>();
  const [values, setValues] = useState<Record<string, string>>({});
  const [source, setSource] = useState<PopularServer>();
  const [isBusy, setIsBusy] = useState(false);

  async function send(command: string, names: string[]) {
    setIsBusy(true);
    const typed = Object.fromEntries(names.map(name => [name, (values[name] ?? '').trim()]));
    const answer = await addServer(command.trim(), typed);
    setIsBusy(false);
    if (!answer) return;
    if ('needs' in answer) return setNeeded({ server: answer.name, names: answer.needs });
    setValues(left => Object.fromEntries(Object.entries(left).filter(([name]) => !names.includes(name))));
    setNeeded(undefined);
    setSource(undefined);
    setText('');
  }

  return {
    text,
    setText,
    needed,
    values,
    setValue: (name: string, value: string) => setValues({ ...values, [name]: value }),
    keyFrom: source?.keyFrom,
    linkFrom: source?.linkFrom,
    isBusy,
    add: () => void send(text, needed?.names ?? []),
    cancel: () => setNeeded(undefined),
    pick(popular: PopularServer) {
      setSource(popular);
      setNeeded(undefined);
      setText(popular.command ?? '');
      if (popular.command) void send(popular.command, []);
    },
  };
}
export type NewServer = ReturnType<typeof useNewServer>;
