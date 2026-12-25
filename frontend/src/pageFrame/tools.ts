import { say, sayFailure } from './line.ts';
import type { DataListener, Given, Readings } from './types.ts';

const LONGEST_ASK = 2000;

const copyOf = (value: unknown): unknown =>
  value === undefined ? undefined : JSON.parse(JSON.stringify(value));

export function offerTools({ data, state }: Given) {
  const listeners: DataListener[] = [];
  let readings = data;
  const read = (name: string) => copyOf(readings[name]?.value);

  const tell = (listener: DataListener) => {
    try {
      listener(read);
    } catch (error) {
      sayFailure(error);
    }
  };

  const tools = Object.freeze({
    data: read,
    at: (name: string) => readings[name]?.at || 0,
    error: (name: string) => readings[name]?.error || '',
    onData(listener: unknown) {
      if (typeof listener !== 'function') return;
      listeners.push(listener as DataListener);
      tell(listener as DataListener);
    },
    refresh: () => say('refresh'),
    ask: (text: unknown) => say('ask', { text: String(text || '').slice(0, LONGEST_ASK) }),
    load: (key: string, otherwise: unknown) => (key in state ? copyOf(state[key]) : otherwise),
    save(key: unknown, value: unknown) {
      state[String(key)] = copyOf(value);
      say('save', { key: String(key), value: copyOf(value) });
    },
  });
  Object.assign(window, { brok: tools });

  return function takeReadings(fresh: Readings) {
    readings = fresh;
    listeners.forEach(tell);
  };
}
